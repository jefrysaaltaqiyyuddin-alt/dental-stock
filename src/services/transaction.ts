import { getCached, invalidateCache, setCached } from '@/lib/cache';
import { createClient } from '@/lib/supabase/client';
import type {
  ConditionSummaryPoint,
  DashboardStats,
  ItemWithStock,
  MonthlyChartPoint,
  RecordTransactionResponse,
  TransactionFormInput,
  TransactionType,
  TransactionWithItem,
} from '@/types/database';
import { getFirstDayOfMonthISO, isDamagedCondition } from '@/utils/format';

export async function recordTransaction(
  input: TransactionFormInput
): Promise<RecordTransactionResponse> {
  const supabase = createClient();

  if (!input.item_id) {
    throw new Error('Silakan pilih barang terlebih dahulu.');
  }
  if (!Number.isInteger(input.quantity) || input.quantity <= 0) {
    throw new Error('Jumlah barang harus berupa bilangan bulat lebih dari 0.');
  }

  const { data, error } = await supabase.rpc('record_inventory_transaction', {
    p_item_id: input.item_id,
    p_type: input.type,
    p_quantity: input.quantity,
    p_transaction_date: input.transaction_date,
    p_funding_source: input.funding_source || '',
    p_purpose: input.purpose || '',
    p_notes: input.notes || '',
  });

  if (error) {
    throw new Error(error.message || 'Gagal mencatat transaksi stok.');
  }

  invalidateCache();
  return data as RecordTransactionResponse;
}

export async function deleteTransaction(id: string): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase.from('transactions').delete().eq('id', id);

  if (error) {
    throw new Error(error.message || 'Gagal menghapus riwayat transaksi.');
  }
  invalidateCache();
}

export async function fetchTransactions(options?: {
  type?: TransactionType | 'ALL';
  itemId?: string;
  startDate?: string;
  endDate?: string;
  limit?: number;
}): Promise<TransactionWithItem[]> {
  const cacheKey = `tx:${JSON.stringify(options || {})}`;
  const cached = getCached<TransactionWithItem[]>(cacheKey, 15_000);
  if (cached) return cached;

  const supabase = createClient();
  let query = supabase
    .from('transactions')
    .select(
      `
      *,
      item:items (
        id,
        item_code,
        name,
        unit,
        condition,
        funding_source,
        is_active
      )
    `
    )
    .order('transaction_date', { ascending: false })
    .order('created_at', { ascending: false });

  if (options?.type && options.type !== 'ALL') {
    query = query.eq('type', options.type);
  }
  if (options?.itemId) {
    query = query.eq('item_id', options.itemId);
  }
  if (options?.startDate) {
    query = query.gte('transaction_date', options.startDate);
  }
  if (options?.endDate) {
    query = query.lte('transaction_date', options.endDate);
  }
  if (options?.limit) {
    query = query.limit(options.limit);
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(error.message || 'Gagal memuat riwayat transaksi.');
  }

  const rows = (data || []) as TransactionWithItem[];
  setCached(cacheKey, rows);
  return rows;
}

export async function fetchDashboardBundle(): Promise<{
  stats: DashboardStats;
  monthlySeries: MonthlyChartPoint[];
  conditionSummary: ConditionSummaryPoint[];
  recentTransactions: TransactionWithItem[];
  lowStockItems: ItemWithStock[];
  damagedItems: ItemWithStock[];
}> {
  const cacheKey = 'dashboard:bundle';
  const cached = getCached<{
    stats: DashboardStats;
    monthlySeries: MonthlyChartPoint[];
    conditionSummary: ConditionSummaryPoint[];
    recentTransactions: TransactionWithItem[];
    lowStockItems: ItemWithStock[];
    damagedItems: ItemWithStock[];
  }>(cacheKey, 20_000);
  if (cached) return cached;

  const supabase = createClient();
  const firstDayOfMonth = getFirstDayOfMonthISO();

  const [itemsRes, txRes] = await Promise.all([
    supabase
      .from('items_with_stock')
      .select('*')
      .eq('is_active', true)
      .order('name', { ascending: true }),
    supabase
      .from('transactions')
      .select(
        `
        *,
        item:items (
          id,
          item_code,
          name,
          unit,
          condition,
          funding_source,
          is_active
        )
      `
      )
      .order('transaction_date', { ascending: false })
      .order('created_at', { ascending: false }),
  ]);

  if (itemsRes.error) {
    throw new Error(itemsRes.error.message || 'Gagal memuat ringkasan inventaris.');
  }
  if (txRes.error) {
    throw new Error(txRes.error.message || 'Gagal memuat data transaksi dashboard.');
  }

  const items = (itemsRes.data || []) as ItemWithStock[];
  const transactions = (txRes.data || []) as TransactionWithItem[];

  const totalItemTypes = items.length;
  const totalStockUnits = items.reduce((sum, item) => sum + (item.current_stock || 0), 0);
  const lowStockItems = items.filter((item) => item.current_stock <= item.minimum_stock);
  const damagedItems = items.filter((item) => isDamagedCondition(item.condition));

  const monthlyIncoming = transactions
    .filter((t) => t.type === 'IN' && t.transaction_date >= firstDayOfMonth)
    .reduce((sum, t) => sum + t.quantity, 0);

  const monthlyOutgoing = transactions
    .filter((t) => t.type === 'OUT' && t.transaction_date >= firstDayOfMonth)
    .reduce((sum, t) => sum + t.quantity, 0);

  // Build 6-month chart series ending current month
  const now = new Date();
  const monthBuckets: Array<{ key: string; label: string; masuk: number; keluar: number }> = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = new Intl.DateTimeFormat('id-ID', {
      month: 'short',
      year: '2-digit',
    }).format(d);
    monthBuckets.push({ key, label, masuk: 0, keluar: 0 });
  }

  transactions.forEach((tx) => {
    const ym = tx.transaction_date?.slice(0, 7);
    const bucket = monthBuckets.find((b) => b.key === ym);
    if (bucket) {
      if (tx.type === 'IN') bucket.masuk += tx.quantity;
      if (tx.type === 'OUT') bucket.keluar += tx.quantity;
    }
  });

  const totalInitialBaseline = items.reduce((s, i) => s + i.initial_stock, 0);
  let runningStock = totalInitialBaseline;
  const earliestBucketKey = monthBuckets[0]?.key || '';
  transactions.forEach((tx) => {
    const ym = tx.transaction_date?.slice(0, 7) || '';
    if (ym < earliestBucketKey) {
      runningStock += tx.type === 'IN' ? tx.quantity : -tx.quantity;
    }
  });

  const monthlySeries: MonthlyChartPoint[] = monthBuckets.map((b) => {
    const net = b.masuk - b.keluar;
    runningStock += net;
    return {
      month: b.key,
      label: b.label,
      masuk: b.masuk,
      keluar: b.keluar,
      pergerakanBersih: net,
      kumulatifStok: Math.max(0, runningStock),
    };
  });

  let baikCount = 0;
  let ringanCount = 0;
  let beratCount = 0;
  items.forEach((item) => {
    const lower = (item.condition || '').toLowerCase();
    if (lower.includes('berat') || lower === 'rusak') {
      beratCount += 1;
    } else if (lower.includes('ringan') || lower.includes('perbaikan')) {
      ringanCount += 1;
    } else {
      baikCount += 1;
    }
  });

  const conditionSummary: ConditionSummaryPoint[] = [
    { name: 'Kondisi Baik', value: baikCount, color: '#16A34A' },
    { name: 'Rusak Ringan', value: ringanCount, color: '#F59E0B' },
    { name: 'Rusak Berat', value: beratCount, color: '#DC2626' },
  ].filter((c) => c.value > 0);

  const bundle = {
    stats: {
      totalItemTypes,
      totalStockUnits,
      monthlyIncoming,
      monthlyOutgoing,
      lowStockCount: lowStockItems.length,
      damagedCount: damagedItems.length,
    },
    monthlySeries,
    conditionSummary,
    recentTransactions: transactions.slice(0, 8),
    lowStockItems,
    damagedItems,
  };
  setCached(cacheKey, bundle);
  return bundle;
}
