-- 024 — snapshot de réservation du stock au moment de la commande
-- L'annulation doit restituer exactement les quantités réellement réservées,
-- même si le propriétaire modifie ensuite le mode de fabrication du produit.

ALTER TABLE public.order_items
  ADD COLUMN IF NOT EXISTS stock_reserved boolean,
  ADD COLUMN IF NOT EXISTS stock_reserved_from_variant boolean;

CREATE OR REPLACE FUNCTION public.create_guest_order(p_payload jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_key text := nullif(btrim(coalesce(p_payload->>'idempotency_key', '')), '');
  v_existing orders%ROWTYPE;
  v_name text := btrim(coalesce(p_payload->>'customer_name', ''));
  v_phone text;
  v_email text := nullif(btrim(coalesce(p_payload->>'email', '')), '');
  v_wilaya smallint;
  v_commune uuid;
  v_method text := coalesce(p_payload->>'delivery_method', '');
  v_address text := nullif(btrim(coalesce(p_payload->>'address', '')), '');
  v_pickup uuid := nullif(p_payload->>'pickup_point_id', '')::uuid;
  v_pickup_name text;
  v_note text := nullif(btrim(coalesce(p_payload->>'note', '')), '');
  v_items jsonb := coalesce(p_payload->'items', '[]'::jsonb);
  v_item jsonb;
  v_lines jsonb := '[]'::jsonb;
  v_qty integer;
  v_product products%ROWTYPE;
  v_variant product_variants%ROWTYPE;
  v_variant_id uuid;
  v_unit integer;
  v_made_to_order boolean;
  v_track_stock boolean;
  v_reserve_from_variant boolean;
  v_subtotal integer := 0;
  v_rate record;
  v_order_id uuid;
  v_number text;
  v_token uuid;
  v_wilaya_name text;
  v_commune_name text;
  v_order_name text;
  v_line record;
BEGIN
  IF v_key IS NULL THEN
    RAISE EXCEPTION 'CLE_IDEMPOTENCE_MANQUANTE';
  END IF;
  IF v_key !~ '^[A-Za-z0-9_-]{20,64}$' THEN
    RAISE EXCEPTION 'CLE_IDEMPOTENCE_INVALIDE';
  END IF;

  -- Serialise retries of the same submission (double-click, network retry).
  PERFORM pg_advisory_xact_lock(hashtextextended(v_key, 0));

  SELECT * INTO v_existing FROM orders WHERE idempotency_key = v_key;
  IF FOUND THEN
    RETURN jsonb_build_object(
      'order_number', v_existing.order_number,
      'tracking_token', v_existing.tracking_token,
      'total_dzd', v_existing.total_dzd,
      'already_exists', true
    );
  END IF;

  IF v_name = '' THEN
    RAISE EXCEPTION 'NOM_REQUIS';
  END IF;

  -- Algerian phone normalisation (+213, 00213, 9 digits).
  v_phone := regexp_replace(coalesce(p_payload->>'phone', ''), '\D', '', 'g');
  IF left(v_phone, 2) = '00' THEN
    v_phone := substr(v_phone, 3);
  END IF;
  IF left(v_phone, 3) = '213' THEN
    v_phone := '0' || substr(v_phone, 4);
  END IF;
  IF length(v_phone) = 9 AND left(v_phone, 1) IN ('5', '6', '7') THEN
    v_phone := '0' || v_phone;
  END IF;
  IF v_phone !~ '^0[5-7][0-9]{8}$' THEN
    RAISE EXCEPTION 'TELEPHONE_INVALIDE';
  END IF;

  -- Serialize orders for one phone number and limit automated COD spam.
  -- Idempotent retries return above this check and never consume the quota.
  PERFORM pg_advisory_xact_lock(hashtextextended('guest-order:' || v_phone, 0));
  IF (
    SELECT count(*) FROM public.orders
    WHERE phone = v_phone AND created_at > now() - interval '10 minutes'
  ) >= 5 THEN
    RAISE EXCEPTION 'TROP_DE_COMMANDES';
  END IF;

  v_wilaya := nullif(p_payload->>'wilaya_code', '')::smallint;
  IF v_wilaya IS NULL THEN
    RAISE EXCEPTION 'WILAYA_REQUISE';
  END IF;

  SELECT name_fr INTO v_wilaya_name FROM wilayas WHERE code = v_wilaya AND is_active;
  IF v_wilaya_name IS NULL THEN
    RAISE EXCEPTION 'WILAYA_INVALIDE';
  END IF;

  v_commune := nullif(p_payload->>'commune_id', '')::uuid;
  IF v_commune IS NULL THEN
    RAISE EXCEPTION 'COMMUNE_REQUISE';
  END IF;

  SELECT name_fr INTO v_commune_name
  FROM communes
  WHERE id = v_commune AND wilaya_code = v_wilaya AND is_active;
  IF v_commune_name IS NULL THEN
    RAISE EXCEPTION 'COMMUNE_INVALIDE';
  END IF;

  IF jsonb_typeof(v_items) <> 'array' OR jsonb_array_length(v_items) = 0 THEN
    RAISE EXCEPTION 'PANIER_VIDE';
  END IF;
  IF jsonb_array_length(v_items) > 20 THEN
    RAISE EXCEPTION 'PANIER_TROP_GRAND';
  END IF;

  -- Pass 1: validate availability and compute every line from database prices.
  FOR v_item IN SELECT * FROM jsonb_array_elements(v_items) LOOP
    v_qty := coalesce((v_item->>'quantity')::integer, 0);
    IF v_qty < 1 OR v_qty > 10 THEN
      RAISE EXCEPTION 'QUANTITE_INVALIDE';
    END IF;

    SELECT * INTO v_product
    FROM products
    WHERE id = nullif(v_item->>'product_id', '')::uuid
    FOR UPDATE;

    IF NOT FOUND OR v_product.status <> 'published' THEN
      RAISE EXCEPTION 'PRODUIT_INDISPONIBLE';
    END IF;

    -- Réinitialisé à chaque ligne : sinon la variante de la ligne précédente
    -- resterait attachée au calcul du prix et du stock.
    v_variant := NULL;
    v_variant_id := nullif(v_item->>'variant_id', '')::uuid;
    v_unit := v_product.price_dzd;
    v_made_to_order := v_product.made_to_order;

    IF v_variant_id IS NOT NULL THEN
      SELECT * INTO v_variant
      FROM product_variants
      WHERE id = v_variant_id AND product_id = v_product.id AND is_active
      FOR UPDATE;
      IF NOT FOUND THEN
        RAISE EXCEPTION 'VARIANTE_INDISPONIBLE';
      END IF;
      IF v_variant.price_dzd IS NOT NULL THEN
        v_unit := v_variant.price_dzd;
      END IF;
      IF v_variant.made_to_order IS NOT NULL THEN
        v_made_to_order := v_variant.made_to_order;
      END IF;
    END IF;

    v_track_stock := NOT v_made_to_order;
    v_reserve_from_variant := false;
    IF v_track_stock THEN
      -- A variant with no stock quantity inherits the parent product stock.
      -- Validate and decrement the same row; never validate the parent and
      -- then subtract from a NULL variant stock column.
      IF v_variant_id IS NOT NULL AND v_variant.stock_quantity IS NOT NULL THEN
        IF v_variant.stock_quantity < v_qty THEN
          RAISE EXCEPTION 'STOCK_INSUFFISANT';
        END IF;
        v_reserve_from_variant := true;
        UPDATE product_variants
        SET stock_quantity = stock_quantity - v_qty
        WHERE id = v_variant_id;
      ELSE
        IF coalesce(v_product.stock_quantity, 0) < v_qty THEN
          RAISE EXCEPTION 'STOCK_INSUFFISANT';
        END IF;
        UPDATE products
        SET stock_quantity = stock_quantity - v_qty
        WHERE id = v_product.id;
      END IF;
    END IF;

    v_subtotal := v_subtotal + (v_unit * v_qty);
    v_lines := v_lines || jsonb_build_object(
      'product_id', v_product.id,
      'variant_id', v_variant_id,
      'product_name', v_product.name,
      'variant_label', v_variant.label,
      'sku', coalesce(v_variant.sku, v_product.sku),
      'unit_price_dzd', v_unit,
      'quantity', v_qty,
      'line_total_dzd', v_unit * v_qty,
      'track_stock', v_track_stock,
      'stock_from_variant', v_reserve_from_variant
    );
  END LOOP;

  -- Delivery price comes only from the database (never from the browser).
  IF v_method NOT IN ('domicile', 'stopdesk') THEN
    RAISE EXCEPTION 'METHODE_LIVRAISON_INVALIDE';
  END IF;
  SELECT * INTO v_rate FROM quote_delivery(v_wilaya, v_commune, v_method);
  IF NOT FOUND THEN
    RAISE EXCEPTION 'LIVRAISON_INDISPONIBLE';
  END IF;
  IF v_rate.price_dzd IS NULL THEN
    RAISE EXCEPTION 'LIVRAISON_INDISPONIBLE';
  END IF;

  IF v_method = 'stopdesk' THEN
    IF v_pickup IS NULL THEN
      RAISE EXCEPTION 'POINT_RELAIS_REQUIS';
    END IF;
    SELECT name INTO v_pickup_name
    FROM pickup_points
    WHERE id = v_pickup AND wilaya_code = v_wilaya AND is_active;
    IF v_pickup_name IS NULL THEN
      RAISE EXCEPTION 'POINT_RELAIS_INVALIDE';
    END IF;
  ELSE
    IF v_address IS NULL THEN
      RAISE EXCEPTION 'ADRESSE_REQUISE';
    END IF;
  END IF;

  v_number := public.next_order_number();

  INSERT INTO orders (
    order_number, idempotency_key, customer_name, phone, email,
    wilaya_code, commune_id, wilaya_name, commune_name,
    delivery_method, delivery_carrier, delivery_eta_min, delivery_eta_max,
    address, pickup_point_id, pickup_point_snapshot, note,
    subtotal_dzd, delivery_dzd, total_dzd
  ) VALUES (
    v_number, v_key, v_name, v_phone, v_email,
    v_wilaya, v_commune, v_wilaya_name, v_commune_name,
    v_method, v_rate.carrier, v_rate.estimated_days_min, v_rate.estimated_days_max,
    v_address, v_pickup, v_pickup_name, v_note,
    v_subtotal, v_rate.price_dzd, v_subtotal + v_rate.price_dzd
  )
  RETURNING id, tracking_token, customer_name INTO v_order_id, v_token, v_order_name;

  -- Pass 2: persist the already-reserved stock snapshots.
  FOR v_line IN SELECT * FROM jsonb_array_elements(v_lines) LOOP
    INSERT INTO order_items (
      order_id, product_id, variant_id, product_name, variant_label, sku,
      unit_price_dzd, quantity, line_total_dzd, stock_reserved, stock_reserved_from_variant
    ) VALUES (
      v_order_id,
      (v_line.value->>'product_id')::uuid,
      nullif(v_line.value->>'variant_id', '')::uuid,
      v_line.value->>'product_name',
      v_line.value->>'variant_label',
      v_line.value->>'sku',
      (v_line.value->>'unit_price_dzd')::integer,
      (v_line.value->>'quantity')::integer,
      (v_line.value->>'line_total_dzd')::integer,
      (v_line.value->>'track_stock')::boolean,
      (v_line.value->>'stock_from_variant')::boolean
    );
    -- Stock was reserved in pass 1 while the corresponding rows were locked.
    -- Keeping pass 2 insert-only prevents duplicate cart lines from overselling.
  END LOOP;

  INSERT INTO order_status_history (order_id, from_status, to_status, actor)
  VALUES (v_order_id, NULL, 'pending', 'client');

  RETURN jsonb_build_object(
    'order_number', v_number,
    'tracking_token', v_token,
    'total_dzd', v_subtotal + v_rate.price_dzd,
    'already_exists', false
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.set_order_status(p_order_id uuid, p_status text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_order orders%ROWTYPE;
  v_item record;
BEGIN
  IF NOT public.is_owner() THEN
    RAISE EXCEPTION 'ACCES_REFUSE';
  END IF;

  SELECT * INTO v_order FROM orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'COMMANDE_INTROUVABLE';
  END IF;

  IF v_order.status = p_status THEN
    RETURN;
  END IF;

  IF NOT (
    (v_order.status = 'pending' AND p_status IN ('confirmed', 'cancelled')) OR
    (v_order.status = 'confirmed' AND p_status IN ('shipped', 'cancelled')) OR
    (v_order.status = 'shipped' AND p_status = 'delivered')
  ) THEN
    RAISE EXCEPTION 'TRANSITION_INVALIDE';
  END IF;

  -- Release the reservation exactly once: only a cancellation releases stock.
  IF p_status = 'cancelled' THEN
    FOR v_item IN
      SELECT i.product_id, i.variant_id, i.quantity, i.stock_reserved,
             i.stock_reserved_from_variant,
             p.made_to_order AS product_mto,
             pv.made_to_order AS variant_mto
      FROM order_items i
      JOIN products p ON p.id = i.product_id
      LEFT JOIN product_variants pv ON pv.id = i.variant_id
      WHERE i.order_id = p_order_id AND i.product_id IS NOT NULL
    LOOP
      -- On ne restitue que ce qui avait été réservé : la variante si sa propre
      -- politique de stock s'appliquait, sinon le produit.
      IF v_item.stock_reserved IS TRUE THEN
        IF v_item.stock_reserved_from_variant IS TRUE THEN
          -- If the variant was deleted, its id was set to NULL by the FK:
          -- never credit that reservation to the parent product by mistake.
          UPDATE product_variants
          SET stock_quantity = stock_quantity + v_item.quantity
          WHERE id = v_item.variant_id;
        ELSE
          UPDATE products
          SET stock_quantity = stock_quantity + v_item.quantity
          WHERE id = v_item.product_id;
        END IF;
      ELSIF v_item.stock_reserved IS NULL
        AND coalesce(v_item.variant_mto, v_item.product_mto) = false THEN
        -- Legacy rows predate reservation snapshots; retain their old fallback.
        IF v_item.variant_id IS NOT NULL THEN
          UPDATE product_variants
          SET stock_quantity = stock_quantity + v_item.quantity
          WHERE id = v_item.variant_id;
        ELSE
          UPDATE products
          SET stock_quantity = stock_quantity + v_item.quantity
          WHERE id = v_item.product_id;
        END IF;
      END IF;
    END LOOP;
  END IF;

  UPDATE orders SET status = p_status WHERE id = p_order_id;

  INSERT INTO order_status_history (order_id, from_status, to_status, actor)
  VALUES (p_order_id, v_order.status, p_status, 'proprietaire');
END;
$$;

REVOKE EXECUTE ON FUNCTION public.create_guest_order(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_guest_order(jsonb) TO anon, authenticated;

REVOKE EXECUTE ON FUNCTION public.set_order_status(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_order_status(uuid, text) TO authenticated;
