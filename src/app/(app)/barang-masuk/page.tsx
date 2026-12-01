'use client';

import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, ArrowDownToLine, Clock, RefreshCw } from 'lucide-react';
import TransactionForm from '@/components/TransactionForm';
import { fetchInventoryItems } from '@/services/inventory';
import { fetchTransactions } from '@/services/transaction';
import type { ItemWithStock, TransactionWithItem } from '@/types/database';
import { formatDate, formatDateTime, formatNumber } from '@/utils/format';

export default function BarangMasukPage() {
  const [items, setItems] = useState<ItemWithStock[]>([]);
  const [history, setHistory] = useState<TransactionWithItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [itemList, txList] = await Promise.all([
        fetchInventoryItems(false),
        fetchTransactions({ type: 'IN', limit: 25 }),
      ]);
      setItems(itemList);
      setHistory(txList);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat data barang masuk.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <div className="space-y-4">
      {error && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-[#DC2626]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      {/* Form */}
      <div className="xl:col-span-5">
        <TransactionForm
          mode="IN"
          items={items}
          loadingItems={loading}
          onSuccess={loadData}
        />
      </div>

      {/* History List */}
      <div className="rounded-2xl border border-slate-200/80 bg-white shadow-xs xl:col-span-7">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-[#16A34A]">
              <ArrowDownToLine className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#163B65]">
                Riwayat Barang Masuk Terbaru
              </h2>
              <p className="text-xs text-slate-500">
                25 transaksi barang masuk terakhir beserta waktu pencatatan
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            className="rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"
            title="Segarkan riwayat"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {loading ? (
          <div className="space-y-3 p-5">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-14 animate-pulse rounded-xl bg-slate-100" />
            ))}
          </div>
        ) : history.length === 0 ? (
          <div className="py-14 text-center text-sm text-slate-500">
            Belum ada pencatatan barang masuk.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 font-semibold text-slate-600 uppercase">
                  <th className="px-4 py-3">Tanggal &amp; Waktu</th>
                  <th className="px-4 py-3">Kode</th>
                  <th className="px-4 py-3">Nama Barang</th>
                  <th className="px-4 py-3 text-right">Jumlah</th>
                  <th className="px-4 py-3">Sumber Dana</th>
                  <th className="px-4 py-3">Keterangan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {history.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50/80">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-800">
                        {formatDate(tx.transaction_date)}
                      </p>
                      <p className="mt-0.5 inline-flex items-center gap-1 text-[10px] text-slate-400">
                        <Clock className="h-3 w-3" />
                        {formatDateTime(tx.created_at)}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono font-semibold text-[#163B65]">
                        {tx.item?.item_code || '-'}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {tx.item?.name || '-'}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-0.5 font-bold text-[#16A34A]">
                        +{formatNumber(tx.quantity)} {tx.item?.unit || ''}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {tx.funding_source || tx.item?.funding_source || '-'}
                    </td>
                    <td className="max-w-[180px] truncate px-4 py-3 text-slate-500">
                      {tx.notes || '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
    </div>
  );
}
