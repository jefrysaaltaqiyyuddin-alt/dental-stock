'use client';

import { useEffect, useState } from 'react';
import { ArrowDownToLine, ArrowUpFromLine, Package, X } from 'lucide-react';
import { fetchTransactions } from '@/services/transaction';
import type { ItemWithStock, TransactionWithItem } from '@/types/database';
import {
  formatDate,
  formatDateTime,
  formatNumber,
  getConditionBadgeClass,
  getStockStatusBadgeClass,
  getStockStatusLabel,
} from '@/utils/format';

interface ItemDetailModalProps {
  item: ItemWithStock | null;
  onClose: () => void;
}

export default function ItemDetailModal({ item, onClose }: ItemDetailModalProps) {
  const [transactions, setTransactions] = useState<TransactionWithItem[]>([]);
  const [loadingTx, setLoadingTx] = useState(false);

  useEffect(() => {
    if (!item) return;
    let active = true;
    setLoadingTx(true);
    fetchTransactions({ itemId: item.id, limit: 10 })
      .then((rows) => {
        if (active) setTransactions(rows);
      })
      .catch(() => {
        if (active) setTransactions([]);
      })
      .finally(() => {
        if (active) setLoadingTx(false);
      });
    return () => {
      active = false;
    };
  }, [item]);

  if (!item) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
    >
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#163B65]/10 text-[#163B65]">
              <Package className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-[#163B65]">
                  {item.item_code}
                </span>
                <span
                  className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${getStockStatusBadgeClass(
                    item.stock_status
                  )}`}
                >
                  {getStockStatusLabel(item.stock_status)}
                </span>
              </div>
              <h2 className="mt-1 text-lg font-bold text-slate-900">{item.name}</h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-6 p-6">
          {/* Stock Calculation Formula Breakdown */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
            <p className="mb-3 text-xs font-semibold tracking-wide text-slate-500 uppercase">
              Rincian Perhitungan Stok Otomatis
            </p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl bg-white p-3 shadow-2xs">
                <p className="text-[11px] text-slate-500">Jumlah Awal</p>
                <p className="mt-1 text-lg font-bold text-slate-900">
                  {formatNumber(item.initial_stock)}
                </p>
              </div>
              <div className="rounded-xl bg-white p-3 shadow-2xs">
                <p className="text-[11px] text-slate-500">Total Masuk</p>
                <p className="mt-1 text-lg font-bold text-[#16A34A]">
                  +{formatNumber(item.total_in)}
                </p>
              </div>
              <div className="rounded-xl bg-white p-3 shadow-2xs">
                <p className="text-[11px] text-slate-500">Total Keluar</p>
                <p className="mt-1 text-lg font-bold text-[#DC2626]">
                  -{formatNumber(item.total_out)}
                </p>
              </div>
              <div className="rounded-xl border border-[#163B65]/20 bg-[#163B65] p-3 text-white shadow-2xs">
                <p className="text-[11px] text-blue-200">Sisa Stok</p>
                <p className="mt-1 text-lg font-bold">
                  {formatNumber(item.current_stock)} {item.unit}
                </p>
              </div>
            </div>
          </div>

          {/* Item Metadata */}
          <div className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
            <div>
              <p className="text-xs text-slate-500">Satuan</p>
              <p className="mt-0.5 font-semibold text-slate-900">{item.unit}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Batas Minimum Stok</p>
              <p className="mt-0.5 font-semibold text-slate-900">
                {formatNumber(item.minimum_stock)} {item.unit}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Kondisi</p>
              <span
                className={`mt-1 inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${getConditionBadgeClass(
                  item.condition
                )}`}
              >
                {item.condition}
              </span>
            </div>
            <div>
              <p className="text-xs text-slate-500">Sumber Dana</p>
              <p className="mt-0.5 font-semibold text-slate-900">
                {item.funding_source || '-'}
              </p>
            </div>
            <div className="sm:col-span-2">
              <p className="text-xs text-slate-500">Keterangan</p>
              <p className="mt-0.5 text-slate-700">{item.description || '-'}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Terakhir Diperbarui</p>
              <p className="mt-0.5 text-xs font-medium text-slate-700">
                {formatDateTime(item.updated_at)}
              </p>
            </div>
          </div>

          {/* Recent Transactions for this item */}
          <div>
            <h3 className="mb-2.5 text-sm font-semibold text-slate-900">
              10 Transaksi Terakhir Barang Ini
            </h3>
            {loadingTx ? (
              <div className="h-24 animate-pulse rounded-xl bg-slate-100" />
            ) : transactions.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">
                Belum ada riwayat transaksi untuk barang ini.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                {transactions.map((tx) => (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs"
                  >
                    <div className="flex items-center gap-2.5">
                      {tx.type === 'IN' ? (
                        <ArrowDownToLine className="h-4 w-4 text-[#16A34A]" />
                      ) : (
                        <ArrowUpFromLine className="h-4 w-4 text-[#DC2626]" />
                      )}
                      <div>
                        <p className="font-semibold text-slate-800">
                          {tx.type === 'IN' ? 'Barang Masuk' : 'Barang Keluar'} ·{' '}
                          {formatDate(tx.transaction_date)}
                        </p>
                        <p className="text-slate-500">
                          {tx.purpose || tx.funding_source || tx.notes || '-'}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`font-bold ${
                        tx.type === 'IN' ? 'text-[#16A34A]' : 'text-[#DC2626]'
                      }`}
                    >
                      {tx.type === 'IN' ? '+' : '-'}
                      {formatNumber(tx.quantity)} {item.unit}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
