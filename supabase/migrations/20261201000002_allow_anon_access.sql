-- ============================================================================
-- Migration 002: Allow anonymous (no-login) access for DentalStock
-- ============================================================================

-- 1. Update RPC record_inventory_transaction to allow NULL auth.uid()
DROP FUNCTION IF EXISTS public.record_inventory_transaction(UUID, VARCHAR, INTEGER, DATE, VARCHAR, VARCHAR, TEXT) CASCADE;
CREATE FUNCTION public.record_inventory_transaction(
  p_item_id UUID,
  p_type VARCHAR,
  p_quantity INTEGER,
  p_transaction_date DATE DEFAULT CURRENT_DATE,
  p_funding_source VARCHAR DEFAULT '',
  p_purpose VARCHAR DEFAULT '',
  p_notes TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_item RECORD;
  v_total_in INTEGER;
  v_total_out INTEGER;
  v_current_stock INTEGER;
  v_new_stock INTEGER;
  v_tx RECORD;
BEGIN
  IF p_type NOT IN ('IN', 'OUT') THEN
    RAISE EXCEPTION 'Jenis transaksi harus IN atau OUT.';
  END IF;

  IF p_quantity IS NULL OR p_quantity <= 0 THEN
    RAISE EXCEPTION 'Jumlah transaksi harus lebih dari 0.';
  END IF;

  SELECT * INTO v_item
  FROM public.items
  WHERE id = p_item_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Barang tidak ditemukan.';
  END IF;

  IF v_item.is_active = FALSE THEN
    RAISE EXCEPTION 'Barang sudah diarsipkan dan tidak dapat ditransaksikan.';
  END IF;

  SELECT
    COALESCE(SUM(CASE WHEN type = 'IN' THEN quantity ELSE 0 END), 0),
    COALESCE(SUM(CASE WHEN type = 'OUT' THEN quantity ELSE 0 END), 0)
  INTO v_total_in, v_total_out
  FROM public.transactions
  WHERE item_id = p_item_id;

  v_current_stock := v_item.initial_stock + v_total_in - v_total_out;

  IF p_type = 'OUT' AND p_quantity > v_current_stock THEN
    RAISE EXCEPTION 'Jumlah barang keluar (%) melebihi stok tersedia (% %).', p_quantity, v_current_stock, v_item.unit;
  END IF;

  INSERT INTO public.transactions (
    item_id,
    type,
    quantity,
    transaction_date,
    funding_source,
    purpose,
    notes,
    created_by
  )
  VALUES (
    p_item_id,
    p_type,
    p_quantity,
    COALESCE(p_transaction_date, CURRENT_DATE),
    COALESCE(p_funding_source, ''),
    COALESCE(p_purpose, ''),
    COALESCE(p_notes, ''),
    auth.uid()
  )
  RETURNING * INTO v_tx;

  IF p_type = 'IN' THEN
    v_new_stock := v_current_stock + p_quantity;
  ELSE
    v_new_stock := v_current_stock - p_quantity;
  END IF;

  RETURN jsonb_build_object(
    'transaction_id', v_tx.id,
    'item_id', v_tx.item_id,
    'type', v_tx.type,
    'quantity', v_tx.quantity,
    'transaction_date', v_tx.transaction_date,
    'previous_stock', v_current_stock,
    'current_stock', v_new_stock,
    'created_at', v_tx.created_at
  );
END;
$$;

-- 2. Update RPC soft_delete_item to allow NULL auth.uid()
DROP FUNCTION IF EXISTS public.soft_delete_item(UUID) CASCADE;
CREATE FUNCTION public.soft_delete_item(p_item_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.items
  SET is_active = FALSE, updated_at = NOW()
  WHERE id = p_item_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Barang tidak ditemukan.';
  END IF;
END;
$$;

-- 3. Open RLS policies for anon & authenticated roles
DROP POLICY IF EXISTS "items_select_public" ON public.items;
CREATE POLICY "items_select_public"
  ON public.items FOR SELECT
  TO anon, authenticated
  USING (TRUE);

DROP POLICY IF EXISTS "items_insert_public" ON public.items;
CREATE POLICY "items_insert_public"
  ON public.items FOR INSERT
  TO anon, authenticated
  WITH CHECK (TRUE);

DROP POLICY IF EXISTS "items_update_public" ON public.items;
CREATE POLICY "items_update_public"
  ON public.items FOR UPDATE
  TO anon, authenticated
  USING (TRUE)
  WITH CHECK (TRUE);

DROP POLICY IF EXISTS "transactions_select_public" ON public.transactions;
CREATE POLICY "transactions_select_public"
  ON public.transactions FOR SELECT
  TO anon, authenticated
  USING (TRUE);

DROP POLICY IF EXISTS "transactions_insert_public" ON public.transactions;
CREATE POLICY "transactions_insert_public"
  ON public.transactions FOR INSERT
  TO anon, authenticated
  WITH CHECK (TRUE);

DROP POLICY IF EXISTS "notifications_select_public" ON public.notifications;
CREATE POLICY "notifications_select_public"
  ON public.notifications FOR SELECT
  TO anon, authenticated
  USING (TRUE);

DROP POLICY IF EXISTS "notifications_insert_public" ON public.notifications;
CREATE POLICY "notifications_insert_public"
  ON public.notifications FOR INSERT
  TO anon, authenticated
  WITH CHECK (TRUE);

DROP POLICY IF EXISTS "notifications_update_public" ON public.notifications;
CREATE POLICY "notifications_update_public"
  ON public.notifications FOR UPDATE
  TO anon, authenticated
  USING (TRUE)
  WITH CHECK (TRUE);

-- 4. Grant table, view, and function privileges to anon & authenticated
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT ON public.items_with_stock TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.items TO anon, authenticated;
GRANT SELECT, INSERT ON public.transactions TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.notifications TO anon, authenticated;
GRANT SELECT ON public.profiles TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_inventory_transaction(UUID, VARCHAR, INTEGER, DATE, VARCHAR, VARCHAR, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.soft_delete_item(UUID) TO anon, authenticated;
