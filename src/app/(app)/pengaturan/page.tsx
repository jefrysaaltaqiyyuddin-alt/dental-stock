'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  BellRing,
  CheckCircle2,
  Database,
  Loader2,
  RefreshCw,
  Save,
} from 'lucide-react';
import { isSupabaseConfigured } from '@/lib/supabase/client';
import { fetchInventoryItems, updateItemMinimumStock } from '@/services/inventory';
import type { ItemWithStock } from '@/types/database';
import { formatNumber } from '@/utils/format';

export default function PengaturanPage() {
  const [items, setItems] = useState<ItemWithStock[]>([]);
  const [minStockDrafts, setMinStockDrafts] = useState<Record<string, string>>({});
  const [savingItemId, setSavingItemId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const loadSettingsData = useCallback(async () => {
    setLoading(true);
    try {
      const itemList = await fetchInventoryItems(false);
      setItems(itemList);
      const drafts: Record<string, string> = {};
      itemList.forEach((item) => {
        drafts[item.id] = String(item.minimum_stock);
      });
      setMinStockDrafts(drafts);
    } catch (err) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal memuat pengaturan.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSettingsData();
  }, [loadSettingsData]);

  async function handleSaveMinStock(item: ItemWithStock) {
    const raw = minStockDrafts[item.id] ?? String(item.minimum_stock);
    const newValue = raw.trim() === '' ? 0 : Math.max(0, Number.parseInt(raw, 10) || 0);
    setSavingItemId(item.id);
    setNotice(null);
    try {
      await updateItemMinimumStock(item.id, newValue);
      setItems((prev) =>
        prev.map((it) => (it.id === item.id ? { ...it, minimum_stock: newValue } : it))
      );
      setNotice({
        type: 'success',
        text: `Batas minimum stok untuk "${item.name}" diperbarui menjadi ${newValue} ${item.unit}.`,
      });
    } catch (err) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal memperbarui batas minimum stok.',
      });
    } finally {
      setSavingItemId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-[#163B65]">Pengaturan Sistem</h2>
          <p className="text-xs text-slate-500">
            Atur batas minimum stok untuk notifikasi otomatis dan pantau status koneksi database.
          </p>
        </div>

        <button
          type="button"
          onClick={loadSettingsData}
          disabled={loading}
          className="inline-flex items-center gap-1.5 self-start rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Segarkan
        </button>
      </div>

      {notice && (
        <div
          className={`flex items-start gap-2.5 rounded-2xl border px-4 py-3 text-sm ${
            notice.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-[#16A34A]'
              : 'border-red-200 bg-red-50 text-[#DC2626]'
          }`}
        >
          {notice.type === 'success' ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <span>{notice.text}</span>
        </div>
      )}

      {/* Minimum Stock Thresholds per Item */}
      <div className="rounded-2xl border border-slate-200/80 bg-white shadow-xs">
        <div className="flex flex-col justify-between gap-2 border-b border-slate-100 px-6 py-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-[#F59E0B]">
              <BellRing className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#163B65]">
                Pengaturan Batas Minimum Stok per Barang
              </h3>
              <p className="text-xs text-slate-500">
                Sistem otomatis memunculkan peringatan ketika sisa stok &le; batas minimum.
              </p>
            </div>
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-700">
            <Database className="h-3.5 w-3.5 text-[#16A34A]" />
            Status Supabase: {isSupabaseConfigured() ? 'Terhubung' : 'Belum Dikonfigurasi'}
          </div>
        </div>

        {loading ? (
          <div className="space-y-3 p-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-12 animate-pulse rounded-xl bg-slate-100" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500">
            Belum ada barang aktif di inventaris. Tambahkan barang terlebih dahulu di menu Data Inventaris.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 font-semibold text-slate-600 uppercase">
                  <th className="px-5 py-3">Kode Barang</th>
                  <th className="px-5 py-3">Nama Alat/Bahan</th>
                  <th className="px-5 py-3 text-right">Sisa Saat Ini</th>
                  <th className="px-5 py-3">Batas Minimum Stok</th>
                  <th className="px-5 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item) => {
                  const draftStr = minStockDrafts[item.id] ?? String(item.minimum_stock);
                  const draftNum =
                    draftStr.trim() === '' ? 0 : Number.parseInt(draftStr, 10) || 0;
                  const changed = draftNum !== item.minimum_stock;
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3 font-mono font-semibold text-[#163B65]">
                        {item.item_code}
                      </td>
                      <td className="px-5 py-3 font-medium text-slate-900">{item.name}</td>
                      <td className="px-5 py-3 text-right font-semibold text-slate-700">
                        {formatNumber(item.current_stock)} {item.unit}
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            inputMode="numeric"
                            min={0}
                            step={1}
                            placeholder="0"
                            value={draftStr}
                            onChange={(e) => {
                              const val = e.target.value;
                              if (val === '' || /^\d+$/.test(val)) {
                                setMinStockDrafts((prev) => ({
                                  ...prev,
                                  [item.id]: val,
                                }));
                              }
                            }}
                            className="w-24 rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm outline-none focus:border-[#2563EB]"
                          />
                          <span className="text-slate-500">{item.unit}</span>
                        </div>
                      </td>
                      <td className="px-5 py-3 text-right">
                        <button
                          type="button"
                          disabled={!changed || savingItemId === item.id}
                          onClick={() => handleSaveMinStock(item)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#163B65] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#0F2947] disabled:bg-slate-200 disabled:text-slate-400"
                        >
                          {savingItemId === item.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Save className="h-3.5 w-3.5" />
                          )}
                          Simpan
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
