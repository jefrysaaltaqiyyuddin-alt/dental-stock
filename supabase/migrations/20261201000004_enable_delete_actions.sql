-- ============================================================================
-- Migration 004: Enable item & transaction delete actions with automatic stock sync
-- ============================================================================

DROP POLICY IF EXISTS "items_delete_public" ON public.items;
CREATE POLICY "items_delete_public"
  ON public.items FOR DELETE
  TO anon, authenticated
  USING (TRUE);

DROP POLICY IF EXISTS "transactions_delete_public" ON public.transactions;
CREATE POLICY "transactions_delete_public"
  ON public.transactions FOR DELETE
  TO anon, authenticated
  USING (TRUE);

GRANT DELETE ON public.items TO anon, authenticated;
GRANT DELETE ON public.transactions TO anon, authenticated;

DROP FUNCTION IF EXISTS public.hard_delete_item(UUID) CASCADE;
CREATE FUNCTION public.hard_delete_item(p_item_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  DELETE FROM public.notifications WHERE item_id = p_item_id;
  DELETE FROM public.transactions WHERE item_id = p_item_id;
  DELETE FROM public.items WHERE id = p_item_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Barang tidak ditemukan.';
  END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION public.hard_delete_item(UUID) TO anon, authenticated;
