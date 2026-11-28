-- The browser only calls the Express API. Supabase Data API roles must not
-- access application tables directly, even if future policy changes occur.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    EXECUTE 'REVOKE ALL PRIVILEGES ON TABLE public.users, public.inventory_items, public.verification_records, public.listings, public.orders, public.order_items, public.stock_movements, public.audit_logs FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE 'REVOKE ALL PRIVILEGES ON TABLE public.users, public.inventory_items, public.verification_records, public.listings, public.orders, public.order_items, public.stock_movements, public.audit_logs FROM authenticated';
  END IF;
END $$;
