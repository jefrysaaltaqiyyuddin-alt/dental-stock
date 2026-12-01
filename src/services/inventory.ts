import { getCached, invalidateCache, setCached } from '@/lib/cache';
import { createClient } from '@/lib/supabase/client';
import type {
  ExcelImportRowPreview,
  ItemFormInput,
  ItemWithStock,
} from '@/types/database';

export async function fetchInventoryItems(includeArchived = false): Promise<ItemWithStock[]> {
  const cacheKey = `items:${includeArchived ? 'all' : 'active'}`;
  const cached = getCached<ItemWithStock[]>(cacheKey);
  if (cached) return cached;

  const supabase = createClient();
  let query = supabase
    .from('items_with_stock')
    .select('*')
    .order('created_at', { ascending: false });

  if (!includeArchived) {
    query = query.eq('is_active', true);
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(error.message || 'Gagal memuat data inventaris.');
  }
  const rows = (data || []) as ItemWithStock[];
  setCached(cacheKey, rows);
  return rows;
}

export async function fetchItemById(id: string): Promise<ItemWithStock | null> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from('items_with_stock')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (error) {
    throw new Error(error.message || 'Gagal memuat detail barang.');
  }
  return data as ItemWithStock | null;
}

export async function fetchExistingItemCodes(): Promise<Set<string>> {
  const supabase = createClient();
  const { data, error } = await supabase.from('items').select('item_code');
  if (error) {
    throw new Error(error.message || 'Gagal memeriksa kode barang.');
  }
  const set = new Set<string>();
  (data || []).forEach((row) => {
    if (row.item_code) {
      set.add(String(row.item_code).trim().toUpperCase());
    }
  });
  return set;
}

export async function createInventoryItem(input: ItemFormInput): Promise<void> {
  const supabase = createClient();
  const code = input.item_code.trim().toUpperCase();

  const { data: existing } = await supabase
    .from('items')
    .select('id')
    .eq('item_code', code)
    .maybeSingle();

  if (existing) {
    throw new Error(`Kode barang "${code}" sudah digunakan. Gunakan kode yang unik.`);
  }

  const { error } = await supabase.from('items').insert({
    item_code: code,
    name: input.name.trim(),
    unit: input.unit.trim(),
    initial_stock: Math.max(0, Math.floor(Number(input.initial_stock) || 0)),
    minimum_stock: Math.max(0, Math.floor(Number(input.minimum_stock) || 0)),
    condition: input.condition.trim() || 'Baik',
    funding_source: input.funding_source.trim() || '-',
    description: input.description.trim(),
    is_active: true,
  });

  if (error) {
    if (error.code === '23505') {
      throw new Error(`Kode barang "${code}" sudah terdaftar.`);
    }
    throw new Error(error.message || 'Gagal menambahkan barang baru.');
  }
  invalidateCache();
}

export async function updateInventoryItem(
  id: string,
  input: ItemFormInput
): Promise<void> {
  const supabase = createClient();
  const code = input.item_code.trim().toUpperCase();

  const { data: duplicate } = await supabase
    .from('items')
    .select('id')
    .eq('item_code', code)
    .neq('id', id)
    .maybeSingle();

  if (duplicate) {
    throw new Error(`Kode barang "${code}" sudah digunakan oleh barang lain.`);
  }

  const { error } = await supabase
    .from('items')
    .update({
      item_code: code,
      name: input.name.trim(),
      unit: input.unit.trim(),
      initial_stock: Math.max(0, Math.floor(Number(input.initial_stock) || 0)),
      minimum_stock: Math.max(0, Math.floor(Number(input.minimum_stock) || 0)),
      condition: input.condition.trim() || 'Baik',
      funding_source: input.funding_source.trim() || '-',
      description: input.description.trim(),
    })
    .eq('id', id);

  if (error) {
    if (error.code === '23505') {
      throw new Error(`Kode barang "${code}" sudah terdaftar.`);
    }
    throw new Error(error.message || 'Gagal memperbarui data barang.');
  }
  invalidateCache();
}

export async function updateItemMinimumStock(
  id: string,
  minimumStock: number
): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase
    .from('items')
    .update({
      minimum_stock: Math.max(0, Math.floor(minimumStock)),
    })
    .eq('id', id);

  if (error) {
    throw new Error(error.message || 'Gagal memperbarui batas minimum stok.');
  }
  invalidateCache();
}

export async function archiveInventoryItem(id: string): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase.rpc('soft_delete_item', {
    p_item_id: id,
  });

  if (error) {
    throw new Error(error.message || 'Gagal mengarsipkan barang.');
  }
  invalidateCache();
}

export async function restoreInventoryItem(id: string): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase
    .from('items')
    .update({ is_active: true })
    .eq('id', id);

  if (error) {
    throw new Error(error.message || 'Gagal mengaktifkan kembali barang.');
  }
  invalidateCache();
}

export async function deleteInventoryItemPermanently(id: string): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase.rpc('hard_delete_item', {
    p_item_id: id,
  });

  if (error) {
    throw new Error(error.message || 'Gagal menghapus barang secara permanen.');
  }
  invalidateCache();
}

export interface ImportBatchResult {
  successCount: number;
  failedCount: number;
  failures: Array<{ rowNumber: number; item_code: string; reason: string }>;
}

/**
 * Migrates Excel rows into Supabase without treating `Sisa` as a new transaction.
 * - `initial_stock` is stored from Excel `Jumlah Awal`.
 * - If Excel `Masuk > 0`, one migration `IN` transaction is recorded.
 * - If Excel `Keluar > 0`, one migration `OUT` transaction is recorded.
 * Thus `Sisa = Jumlah Awal + Masuk - Keluar` stays 100% consistent and traceable.
 */
export async function importExcelRows(
  rows: ExcelImportRowPreview[],
  migrationDate: string
): Promise<ImportBatchResult> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let successCount = 0;
  let failedCount = 0;
  const failures: Array<{ rowNumber: number; item_code: string; reason: string }> = [];

  for (const row of rows) {
    if (!row.isValid) {
      failedCount += 1;
      failures.push({
        rowNumber: row.rowNumber,
        item_code: row.item_code || '-',
        reason: row.errors.join('; '),
      });
      continue;
    }

    try {
      const { data: insertedItem, error: itemError } = await supabase
        .from('items')
        .insert({
          item_code: row.item_code,
          name: row.name,
          unit: row.unit,
          initial_stock: row.initial_stock,
          minimum_stock: 5,
          condition: row.condition || 'Baik',
          funding_source: row.funding_source || '-',
          description: row.description || '',
          is_active: true,
        })
        .select('id')
        .single();

      if (itemError || !insertedItem) {
        throw new Error(itemError?.message || 'Gagal menyimpan master barang.');
      }

      if (row.masuk > 0) {
        const { error: inErr } = await supabase.from('transactions').insert({
          item_id: insertedItem.id,
          type: 'IN',
          quantity: row.masuk,
          transaction_date: migrationDate,
          funding_source: row.funding_source || '-',
          purpose: 'Migrasi Data Excel',
          notes: 'Migrasi akumulasi barang masuk dari file Excel',
          created_by: user?.id ?? null,
        });
        if (inErr) {
          throw new Error(`Barang tersimpan, tetapi gagal mencatat migrasi Masuk: ${inErr.message}`);
        }
      }

      if (row.keluar > 0) {
        const { error: outErr } = await supabase.from('transactions').insert({
          item_id: insertedItem.id,
          type: 'OUT',
          quantity: row.keluar,
          transaction_date: migrationDate,
          funding_source: '',
          purpose: 'Migrasi Data Excel',
          notes: 'Migrasi akumulasi barang keluar dari file Excel',
          created_by: user?.id ?? null,
        });
        if (outErr) {
          throw new Error(`Barang tersimpan, tetapi gagal mencatat migrasi Keluar: ${outErr.message}`);
        }
      }

      successCount += 1;
    } catch (err) {
      failedCount += 1;
      failures.push({
        rowNumber: row.rowNumber,
        item_code: row.item_code,
        reason: err instanceof Error ? err.message : 'Kesalahan tidak diketahui',
      });
    }
  }

  invalidateCache();
  return { successCount, failedCount, failures };
}
