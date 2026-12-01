-- Ensure anon and authenticated roles have table, view, and RPC privileges
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT ON public.items_with_stock TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.items TO anon, authenticated;
GRANT SELECT, INSERT ON public.transactions TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.notifications TO anon, authenticated;
GRANT SELECT ON public.profiles TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_inventory_transaction(UUID, VARCHAR, INTEGER, DATE, VARCHAR, VARCHAR, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.soft_delete_item(UUID) TO anon, authenticated;
