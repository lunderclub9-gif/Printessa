-- 026 — empêcher la suppression d'une variante qui porte encore
-- une réservation de stock liée à une commande non terminée.

CREATE OR REPLACE FUNCTION public.prevent_variant_delete_with_active_orders()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM public.order_items oi
    JOIN public.orders o ON o.id = oi.order_id
    WHERE oi.variant_id = OLD.id
      AND o.status IN ('pending', 'confirmed', 'shipped')
  ) THEN
    RAISE EXCEPTION 'VARIANTE_COMMANDE_ACTIVE';
  END IF;

  RETURN OLD;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.prevent_variant_delete_with_active_orders()
  FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS protect_variant_stock_with_active_orders
  ON public.product_variants;

CREATE TRIGGER protect_variant_stock_with_active_orders
  BEFORE DELETE ON public.product_variants
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_variant_delete_with_active_orders();
