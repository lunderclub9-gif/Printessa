-- 025 — réduire l'exposition des RPC propriétaire et des helpers internes.
-- Les RPC de propriétaire restent exécutables par authenticated : leurs corps
-- vérifient is_owner(). Les appels anon sont retirés explicitement (REVOKE
-- PUBLIC seul ne supprime pas un GRANT direct déjà accordé à anon).

DO $$
DECLARE
  v_function record;
BEGIN
  FOR v_function IN
    SELECT p.oid::regprocedure AS signature
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname = ANY (ARRAY[
        'create_custom_quote',
        'create_custom_quote_from_estimate',
        'owner_approve_custom_request',
        'owner_reject_custom_request',
        'set_custom_request_status',
        'quote_custom_manufacturing',
        'begin_custom_request_deletion',
        'finish_custom_request_deletion',
        'delete_order',
        'delete_delivered_order',
        'set_order_status',
        'log_owner_event',
        'owner_dashboard_stats',
        'product_cost_estimate'
      ])
  LOOP
    EXECUTE format(
      'REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon',
      v_function.signature
    );
  END LOOP;

  -- Helpers internes : retirer l'accès API et fixer leur search_path.
  FOR v_function IN
    SELECT p.oid::regprocedure AS signature, p.prosecdef AS is_security_definer
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname = ANY (ARRAY[
        'manufacturing_calculate_full',
        'customer_quote_breakdown',
        'update_updated_at',
        'next_order_number',
        'audit_row',
        'expire_previous_custom_quotes',
        'guard_custom_request_status',
        'handle_new_user',
        'prevent_role_change',
        'set_order_item_variant_label'
      ])
  LOOP
    EXECUTE format(
      'REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon, authenticated',
      v_function.signature
    );
    IF NOT v_function.is_security_definer THEN
      EXECUTE format(
        'ALTER FUNCTION %s SET search_path = pg_catalog, public, pg_temp',
        v_function.signature
      );
    END IF;
  END LOOP;
END;
$$;

-- Apply the same safe path to every SECURITY DEFINER function in the exposed
-- public schema, including guest RPCs and the is_owner() policy helper.
-- This single pass also covers owner RPCs and manufacturing_calculate_full().
DO $$
DECLARE
  v_signature regprocedure;
BEGIN
  FOR v_signature IN
    SELECT p.oid::regprocedure
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.prosecdef
  LOOP
    EXECUTE format(
      'ALTER FUNCTION %s SET search_path = pg_catalog, public, pg_temp',
      v_signature
    );
  END LOOP;
END;
$$;
