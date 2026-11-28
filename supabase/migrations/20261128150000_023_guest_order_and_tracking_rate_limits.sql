-- 023 — index de limitation COD et protection persistante du suivi
-- La création de commande avec limite par téléphone est définie dans 024,
-- après l'ajout du snapshot de réservation du stock.
-- Les échecs de suivi sont comptabilisés sans exception SQL, afin que la
-- transaction valide réellement le compteur même lorsque la commande est inconnue.

-- Le suivi historique utilisait tracking_attempts (migration 005). La fonction
-- track_order ci-dessous ne le consulte plus : le compteur persistant remplace
-- entièrement cette ancienne table temporaire.
DROP TABLE IF EXISTS public.tracking_attempts;

CREATE INDEX IF NOT EXISTS idx_orders_phone_created
  ON public.orders (phone, created_at DESC);

CREATE TABLE IF NOT EXISTS public.tracking_rate_limits (
  phone_key bigint PRIMARY KEY,
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  window_started_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_tracking_rate_limits_updated
  ON public.tracking_rate_limits (updated_at);

ALTER TABLE public.tracking_rate_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.tracking_rate_limits FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.record_tracking_failure(p_phone_key bigint)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
BEGIN
  INSERT INTO public.tracking_rate_limits (
    phone_key, attempts, window_started_at, updated_at
  )
  VALUES (p_phone_key, 1, now(), now())
  ON CONFLICT (phone_key) DO UPDATE
  SET attempts = CASE
        WHEN public.tracking_rate_limits.window_started_at <= now() - interval '15 minutes'
          THEN 1
        ELSE public.tracking_rate_limits.attempts + 1
      END,
      window_started_at = CASE
        WHEN public.tracking_rate_limits.window_started_at <= now() - interval '15 minutes'
          THEN now()
        ELSE public.tracking_rate_limits.window_started_at
      END,
      updated_at = now();

  -- Nettoyage opportuniste : environ 1/64 des téléphones déclenche le balayage.
  IF mod(p_phone_key, 64) = 0 THEN
    DELETE FROM public.tracking_rate_limits
    WHERE updated_at < now() - interval '1 day';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.track_order(p_order_number text, p_phone text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_number text := upper(btrim(coalesce(p_order_number, '')));
  v_phone text := right(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'), 9);
  v_phone_key bigint;
  v_attempts integer := 0;
  v_result jsonb;
BEGIN
  -- Sans numéro de téléphone valide, aucune clé de limitation fiable n'existe.
  IF v_phone !~ '^[5-7][0-9]{8}$' THEN
    RETURN NULL;
  END IF;

  v_phone_key := hashtextextended(v_phone, 9175);
  PERFORM pg_advisory_xact_lock(v_phone_key);

  SELECT attempts INTO v_attempts
  FROM public.tracking_rate_limits
  WHERE phone_key = v_phone_key
    AND window_started_at > now() - interval '15 minutes';

  IF coalesce(v_attempts, 0) >= 8 THEN
    RETURN NULL;
  END IF;

  -- Une entrée mal formée compte aussi comme échec pour ce téléphone.
  IF v_number !~ '^LND-[0-9]{4}-[0-9]{5,}$' THEN
    PERFORM public.record_tracking_failure(v_phone_key);
    RETURN NULL;
  END IF;

  SELECT jsonb_build_object(
    'order_number', o.order_number,
    'status', o.status,
    'created_at', o.created_at,
    'total_dzd', o.total_dzd,
    'wilaya', o.wilaya_name,
    'commune', o.commune_name,
    'delivery_method', o.delivery_method,
    'items_count', (
      SELECT count(*) FROM public.order_items i WHERE i.order_id = o.id
    )
  )
  INTO v_result
  FROM public.orders o
  WHERE o.order_number = v_number
    AND right(regexp_replace(o.phone, '\D', '', 'g'), 9) = v_phone;

  IF v_result IS NULL THEN
    PERFORM public.record_tracking_failure(v_phone_key);
    RETURN NULL;
  END IF;

  RETURN v_result;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.track_order(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.track_order(text, text) TO anon, authenticated;

REVOKE EXECUTE ON FUNCTION public.record_tracking_failure(bigint)
  FROM PUBLIC, anon, authenticated;
