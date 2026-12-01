-- ============================================================================
-- DentalStock - Sistem Informasi Manajemen Inventaris Alat & Bahan Kesehatan Gigi
-- Migration 001: Initial Schema, Views, Triggers, RPC Functions & RLS Policies
-- ============================================================================

-- Enable pgcrypto if needed for gen_random_uuid()
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- 1. TABLES
-- ============================================================================

-- Table: profiles (linked to auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name VARCHAR(255) NOT NULL DEFAULT 'Administrator',
  email VARCHAR(255) NOT NULL,
  role VARCHAR(50) NOT NULL DEFAULT 'admin' CHECK (role IN ('admin', 'staff', 'viewer')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Table: items (Master data alat dan bahan kesehatan gigi)
CREATE TABLE IF NOT EXISTS public.items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  item_code VARCHAR(100) NOT NULL UNIQUE,
  name VARCHAR(255) NOT NULL,
  unit VARCHAR(50) NOT NULL,
  initial_stock INTEGER NOT NULL DEFAULT 0 CHECK (initial_stock >= 0),
  minimum_stock INTEGER NOT NULL DEFAULT 5 CHECK (minimum_stock >= 0),
  condition VARCHAR(50) NOT NULL DEFAULT 'Baik',
  funding_source VARCHAR(150) NOT NULL DEFAULT '-',
  description TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Table: transactions (Riwayat barang masuk & keluar)
CREATE TABLE IF NOT EXISTS public.transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id UUID NOT NULL REFERENCES public.items(id) ON DELETE RESTRICT,
  type VARCHAR(10) NOT NULL CHECK (type IN ('IN', 'OUT')),
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  transaction_date DATE NOT NULL DEFAULT CURRENT_DATE,
  funding_source VARCHAR(150) DEFAULT '',
  purpose VARCHAR(255) DEFAULT '',
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL
);

-- Table: notifications (Peringatan stok menipis, habis, dan kondisi rusak)
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id UUID NOT NULL REFERENCES public.items(id) ON DELETE CASCADE,
  title VARCHAR(255) NOT NULL,
  message TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 2. INDEXES
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_items_item_code ON public.items(item_code);
CREATE INDEX IF NOT EXISTS idx_items_name ON public.items(name);
CREATE INDEX IF NOT EXISTS idx_items_is_active ON public.items(is_active);
CREATE INDEX IF NOT EXISTS idx_items_condition ON public.items(condition);
CREATE INDEX IF NOT EXISTS idx_items_funding_source ON public.items(funding_source);

CREATE INDEX IF NOT EXISTS idx_transactions_item_id ON public.transactions(item_id);
CREATE INDEX IF NOT EXISTS idx_transactions_type ON public.transactions(type);
CREATE INDEX IF NOT EXISTS idx_transactions_date ON public.transactions(transaction_date DESC);
CREATE INDEX IF NOT EXISTS idx_transactions_created_at ON public.transactions(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_notifications_item_id ON public.notifications(item_id);
CREATE INDEX IF NOT EXISTS idx_notifications_is_read ON public.notifications(is_read);
CREATE INDEX IF NOT EXISTS idx_notifications_created_at ON public.notifications(created_at DESC);

-- ============================================================================
-- 3. VIEW: items_with_stock (SISA = JUMLAH AWAL + TOTAL MASUK - TOTAL KELUAR)
-- ============================================================================

CREATE OR REPLACE VIEW public.items_with_stock
WITH (security_invoker = true) AS
SELECT
  i.id,
  i.item_code,
  i.name,
  i.unit,
  i.initial_stock,
  COALESCE(SUM(CASE WHEN t.type = 'IN' THEN t.quantity ELSE 0 END), 0)::INTEGER AS total_in,
  COALESCE(SUM(CASE WHEN t.type = 'OUT' THEN t.quantity ELSE 0 END), 0)::INTEGER AS total_out,
  (
    i.initial_stock
    + COALESCE(SUM(CASE WHEN t.type = 'IN' THEN t.quantity ELSE 0 END), 0)
    - COALESCE(SUM(CASE WHEN t.type = 'OUT' THEN t.quantity ELSE 0 END), 0)
  )::INTEGER AS current_stock,
  i.minimum_stock,
  i.condition,
  i.funding_source,
  i.description,
  i.is_active,
  i.created_at,
  i.updated_at,
  CASE
    WHEN (
      i.initial_stock
      + COALESCE(SUM(CASE WHEN t.type = 'IN' THEN t.quantity ELSE 0 END), 0)
      - COALESCE(SUM(CASE WHEN t.type = 'OUT' THEN t.quantity ELSE 0 END), 0)
    ) <= 0 THEN 'HABIS'
    WHEN (
      i.initial_stock
      + COALESCE(SUM(CASE WHEN t.type = 'IN' THEN t.quantity ELSE 0 END), 0)
      - COALESCE(SUM(CASE WHEN t.type = 'OUT' THEN t.quantity ELSE 0 END), 0)
    ) <= i.minimum_stock THEN 'MENIPIS'
    ELSE 'AMAN'
  END AS stock_status
FROM public.items i
LEFT JOIN public.transactions t ON t.item_id = i.id
GROUP BY i.id;

-- ============================================================================
-- 4. FUNCTIONS & TRIGGERS
-- ============================================================================

-- Auto update updated_at column on items
DROP FUNCTION IF EXISTS public.set_updated_at() CASCADE;
CREATE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_items_updated_at ON public.items;
CREATE TRIGGER trg_items_updated_at
  BEFORE UPDATE ON public.items
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Auto create profile when a new user signs up in auth.users
DROP FUNCTION IF EXISTS public.handle_new_user() CASCADE;
CREATE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1), 'Administrator'),
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data->>'role', 'admin')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- Synchronize automatic stock & condition notifications for an item
DROP FUNCTION IF EXISTS public.sync_item_notifications(UUID) CASCADE;
CREATE FUNCTION public.sync_item_notifications(p_item_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_item RECORD;
  v_total_in INTEGER;
  v_total_out INTEGER;
  v_current_stock INTEGER;
  v_stock_title VARCHAR(255);
  v_stock_msg TEXT;
  v_cond_title VARCHAR(255);
  v_cond_msg TEXT;
BEGIN
  SELECT * INTO v_item FROM public.items WHERE id = p_item_id;
  IF NOT FOUND THEN
    RETURN;
  END IF;

  -- If item was soft-deleted/archived, mark its unread notifications as read
  IF v_item.is_active = FALSE THEN
    UPDATE public.notifications
    SET is_read = TRUE
    WHERE item_id = p_item_id AND is_read = FALSE;
    RETURN;
  END IF;

  SELECT
    COALESCE(SUM(CASE WHEN type = 'IN' THEN quantity ELSE 0 END), 0),
    COALESCE(SUM(CASE WHEN type = 'OUT' THEN quantity ELSE 0 END), 0)
  INTO v_total_in, v_total_out
  FROM public.transactions
  WHERE item_id = p_item_id;

  v_current_stock := v_item.initial_stock + v_total_in - v_total_out;

  -- Check stock threshold
  IF v_current_stock <= 0 THEN
    v_stock_title := 'Stok Habis: ' || v_item.name;
    v_stock_msg := 'Stok ' || v_item.name || ' (' || v_item.item_code || ') saat ini habis (0 ' || v_item.unit || '). Segera lakukan pengadaan ulang.';

    IF NOT EXISTS (
      SELECT 1 FROM public.notifications
      WHERE item_id = p_item_id AND title = v_stock_title AND is_read = FALSE
    ) THEN
      INSERT INTO public.notifications (item_id, title, message, is_read)
      VALUES (p_item_id, v_stock_title, v_stock_msg, FALSE);
    END IF;
  ELSIF v_current_stock <= v_item.minimum_stock THEN
    v_stock_title := 'Stok Menipis: ' || v_item.name;
    v_stock_msg := 'Sisa stok ' || v_item.name || ' (' || v_item.item_code || ') tersisa ' || v_current_stock || ' ' || v_item.unit || ' (batas minimum: ' || v_item.minimum_stock || ' ' || v_item.unit || ').';

    IF NOT EXISTS (
      SELECT 1 FROM public.notifications
      WHERE item_id = p_item_id AND title = v_stock_title AND is_read = FALSE
    ) THEN
      INSERT INTO public.notifications (item_id, title, message, is_read)
      VALUES (p_item_id, v_stock_title, v_stock_msg, FALSE);
    END IF;
  END IF;

  -- Check damaged condition
  IF LOWER(v_item.condition) LIKE '%rusak%' THEN
    v_cond_title := 'Kondisi Barang Rusak: ' || v_item.name;
    v_cond_msg := 'Barang ' || v_item.name || ' (' || v_item.item_code || ') tercatat memiliki kondisi "' || v_item.condition || '". Perlu pengecekan atau penggantian.';

    IF NOT EXISTS (
      SELECT 1 FROM public.notifications
      WHERE item_id = p_item_id AND title = v_cond_title AND is_read = FALSE
    ) THEN
      INSERT INTO public.notifications (item_id, title, message, is_read)
      VALUES (p_item_id, v_cond_title, v_cond_msg, FALSE);
    END IF;
  END IF;
END;
$$;

DROP FUNCTION IF EXISTS public.trg_sync_notifications_from_item() CASCADE;
CREATE FUNCTION public.trg_sync_notifications_from_item()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public.sync_item_notifications(NEW.id);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_items_sync_notifications ON public.items;
CREATE TRIGGER trg_items_sync_notifications
  AFTER INSERT OR UPDATE OF initial_stock, minimum_stock, condition, is_active, name ON public.items
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_sync_notifications_from_item();

DROP FUNCTION IF EXISTS public.trg_sync_notifications_from_transaction() CASCADE;
CREATE FUNCTION public.trg_sync_notifications_from_transaction()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public.sync_item_notifications(NEW.item_id);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_transactions_sync_notifications ON public.transactions;
CREATE TRIGGER trg_transactions_sync_notifications
  AFTER INSERT ON public.transactions
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_sync_notifications_from_transaction();

-- ============================================================================
-- 5. ATOMIC RPC FUNCTIONS FOR INVENTORY & TRANSACTIONS
-- ============================================================================

-- Atomic transaction recorder with row-level lock (prevents race conditions & negative stock)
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
SECURITY INVOKER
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
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Autentikasi diperlukan untuk mencatat transaksi.';
  END IF;

  IF p_type NOT IN ('IN', 'OUT') THEN
    RAISE EXCEPTION 'Jenis transaksi harus IN atau OUT.';
  END IF;

  IF p_quantity IS NULL OR p_quantity <= 0 THEN
    RAISE EXCEPTION 'Jumlah transaksi harus lebih dari 0.';
  END IF;

  -- Lock the item row to guarantee consistent concurrent stock calculation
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

-- Soft delete (archive) item while preserving transaction history
DROP FUNCTION IF EXISTS public.soft_delete_item(UUID) CASCADE;
CREATE FUNCTION public.soft_delete_item(p_item_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Autentikasi diperlukan.';
  END IF;

  UPDATE public.items
  SET is_active = FALSE, updated_at = NOW()
  WHERE id = p_item_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Barang tidak ditemukan.';
  END IF;
END;
$$;

-- ============================================================================
-- 6. ROW LEVEL SECURITY (RLS)
-- ============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- Profiles policies
DROP POLICY IF EXISTS "profiles_select_authenticated" ON public.profiles;
CREATE POLICY "profiles_select_authenticated"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (TRUE);

DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
CREATE POLICY "profiles_update_own"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "profiles_insert_own" ON public.profiles;
CREATE POLICY "profiles_insert_own"
  ON public.profiles FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

-- Items policies (authenticated users can view, create, update; no hard delete)
DROP POLICY IF EXISTS "items_select_authenticated" ON public.items;
CREATE POLICY "items_select_authenticated"
  ON public.items FOR SELECT
  TO authenticated
  USING (TRUE);

DROP POLICY IF EXISTS "items_insert_authenticated" ON public.items;
CREATE POLICY "items_insert_authenticated"
  ON public.items FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role IN ('admin', 'staff')
    )
    OR NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid())
  );

DROP POLICY IF EXISTS "items_update_authenticated" ON public.items;
CREATE POLICY "items_update_authenticated"
  ON public.items FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role IN ('admin', 'staff')
    )
    OR NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid())
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role IN ('admin', 'staff')
    )
    OR NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid())
  );

-- Transactions policies (immutable ledger: SELECT and INSERT only, no UPDATE/DELETE)
DROP POLICY IF EXISTS "transactions_select_authenticated" ON public.transactions;
CREATE POLICY "transactions_select_authenticated"
  ON public.transactions FOR SELECT
  TO authenticated
  USING (TRUE);

DROP POLICY IF EXISTS "transactions_insert_authenticated" ON public.transactions;
CREATE POLICY "transactions_insert_authenticated"
  ON public.transactions FOR INSERT
  TO authenticated
  WITH CHECK (
    (created_by IS NULL OR created_by = auth.uid())
    AND (
      EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id = auth.uid() AND p.role IN ('admin', 'staff')
      )
      OR NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid())
    )
  );

-- Notifications policies
DROP POLICY IF EXISTS "notifications_select_authenticated" ON public.notifications;
CREATE POLICY "notifications_select_authenticated"
  ON public.notifications FOR SELECT
  TO authenticated
  USING (TRUE);

DROP POLICY IF EXISTS "notifications_update_authenticated" ON public.notifications;
CREATE POLICY "notifications_update_authenticated"
  ON public.notifications FOR UPDATE
  TO authenticated
  USING (TRUE)
  WITH CHECK (TRUE);

DROP POLICY IF EXISTS "notifications_insert_authenticated" ON public.notifications;
CREATE POLICY "notifications_insert_authenticated"
  ON public.notifications FOR INSERT
  TO authenticated
  WITH CHECK (TRUE);
