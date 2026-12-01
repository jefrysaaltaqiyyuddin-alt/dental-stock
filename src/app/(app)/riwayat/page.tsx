'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowDownToLine,
  ArrowUpDown,
  ArrowUpFromLine,
  ChevronLeft,
  ChevronRight,
  Eye,
  History,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import ConfirmDialog from '@/components/ConfirmDialog';
import { invalidateCache } from '@/lib/cache';
import { deleteTransaction, fetchTransactions } from '@/services/transaction';
import type { TransactionWithItem } from '@/types/database';
import { formatDate, formatDateTime, formatNumber } from '@/utils/format';

type TxSortField = 'transaction_date' | 'item_code' | 'name' | 'type' | 'quantity';
const PAGE_SIZE = 12;

export default function RiwayatPage() {
  const [transactions, setTransactions] = useState<TransactionWithItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [typeFilter, setTypeFilter] = useState<'ALL' | 'IN' | 'OUT'>('ALL');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortField, setSortField] = useState<TxSortField>('transaction_date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [detailTx, setDetailTx] = useState<TransactionWithItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TransactionWithItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchTransactions({
        type: typeFilter,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      });
      setTransactions(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal memuat riwayat transaksi.'
      );
    } finally {
      setLoading(false);
    }
  }, [typeFilter, startDate, endDate]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setError(null);
    try {
      await deleteTransaction(deleteTarget.id);
      setDeleteTarget(null);
      await loadHistory();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus riwayat transaksi.');
    } finally {
      setDeleting(false);
    }
  }

  const filteredAndSorted = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = transactions.filter((tx) => {
      if (!q) return true;
      const name = (tx.item?.name || '').toLowerCase();
      const code = (tx.item?.item_code || '').toLowerCase();
      const notes = (tx.notes || '').toLowerCase();
      return name.includes(q) || code.includes(q) || notes.includes(q);
    });

    return [...filtered].sort((a, b) => {
      const dir = sortDir === 'asc' ? 1 : -1;
      if (sortField === 'quantity') return (a.quantity - b.quantity) * dir;
      if (sortField === 'transaction_date') {
        return a.transaction_date.localeCompare(b.transaction_date) * dir;
      }
      if (sortField === 'type') return a.type.localeCompare(b.type) * dir;
      if (sortField === 'item_code') {
        return (a.item?.item_code || '').localeCompare(b.item?.item_code || '') * dir;
      }
      return (a.item?.name || '').localeCompare(b.item?.name || '') * dir;
    });
  }, [transactions, searchQuery, sortField, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filteredAndSorted.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = filteredAndSorted.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  function toggleSort(field: TxSortField) {
    if (sortField === field) {
      setSortDir((p) => (p === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir('asc');
    }
    setPage(1);
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-[#163B65]">Riwayat Transaksi</h2>
          <p className="text-xs text-slate-500">
            Catatan mutasi barang masuk dan barang keluar beserta perhitungan stok otomatis.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            invalidateCache();
            loadHistory();
          }}
          disabled={loading}
          className="inline-flex items-center gap-1.5 self-start rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Segarkan
        </button>
      </div>

      {error && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-[#DC2626]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Filter Bar */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12 lg:items-end">
          <div className="sm:col-span-2 lg:col-span-4">
            <label className="mb-1 block text-[11px] font-semibold text-slate-500">
              Pencarian
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Cari nama barang, kode, atau keterangan..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2.5 pr-4 pl-10 text-sm outline-none focus:border-[#2563EB] focus:bg-white"
              />
            </div>
          </div>

          <div className="sm:col-span-2 lg:col-span-4">
            <label className="mb-1 block text-[11px] font-semibold text-slate-500">
              Jenis Transaksi
            </label>
            <div className="grid grid-cols-3 gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
              {(['ALL', 'IN', 'OUT'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => {
                    setTypeFilter(tab);
                    setPage(1);
                  }}
                  className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    typeFilter === tab
                      ? 'bg-[#163B65] text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab === 'ALL' ? 'Semua' : tab === 'IN' ? 'Masuk' : 'Keluar'}
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-2">
            <label className="mb-1 block text-[11px] font-semibold text-slate-500">
              Dari Tanggal
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setPage(1);
              }}
              aria-label="Tanggal awal"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#2563EB]"
            />
          </div>

          <div className="lg:col-span-2">
            <label className="mb-1 block text-[11px] font-semibold text-slate-500">
              Sampai Tanggal
            </label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setPage(1);
              }}
              aria-label="Tanggal akhir"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#2563EB]"
            />
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-2xl border border-slate-200/80 bg-white shadow-xs">
        {loading ? (
          <div className="space-y-3 p-6">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-12 animate-pulse rounded-xl bg-slate-100" />
            ))}
          </div>
        ) : filteredAndSorted.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-14 text-center">
            <History className="h-10 w-10 text-slate-300" />
            <p className="mt-3 text-sm font-semibold text-slate-700">
              Belum ada transaksi yang sesuai filter
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold tracking-wider text-slate-600 uppercase">
                    <th className="px-4 py-3.5 text-center">Nomor</th>
                    <th className="px-4 py-3.5">
                      <button
                        type="button"
                        onClick={() => toggleSort('transaction_date')}
                        className="inline-flex items-center gap-1 hover:text-[#163B65]"
                      >
                        Tanggal
                        <ArrowUpDown className="h-3.5 w-3.5" />
                      </button>
                    </th>
                    <th className="px-4 py-3.5">
                      <button
                        type="button"
                        onClick={() => toggleSort('item_code')}
                        className="inline-flex items-center gap-1 hover:text-[#163B65]"
                      >
                        Kode Barang
                        <ArrowUpDown className="h-3.5 w-3.5" />
                      </button>
                    </th>
                    <th className="px-4 py-3.5">
                      <button
                        type="button"
                        onClick={() => toggleSort('name')}
                        className="inline-flex items-center gap-1 hover:text-[#163B65]"
                      >
                        Nama Barang
                        <ArrowUpDown className="h-3.5 w-3.5" />
                      </button>
                    </th>
                    <th className="px-4 py-3.5">
                      <button
                        type="button"
                        onClick={() => toggleSort('type')}
                        className="inline-flex items-center gap-1 hover:text-[#163B65]"
                      >
                        Jenis Transaksi
                        <ArrowUpDown className="h-3.5 w-3.5" />
                      </button>
                    </th>
                    <th className="px-4 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => toggleSort('quantity')}
                        className="inline-flex items-center gap-1 hover:text-[#163B65]"
                      >
                        Jumlah
                        <ArrowUpDown className="h-3.5 w-3.5" />
                      </button>
                    </th>
                    <th className="px-4 py-3.5">Keterangan</th>
                    <th className="px-4 py-3.5 text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paginated.map((tx, idx) => {
                    const rowNum = (safePage - 1) * PAGE_SIZE + idx + 1;
                    const isIn = tx.type === 'IN';
                    return (
                      <tr key={tx.id} className="hover:bg-slate-50/80">
                        <td className="px-4 py-3.5 text-center text-xs text-slate-500">
                          {rowNum}
                        </td>
                        <td className="px-4 py-3.5 text-xs">
                          <p className="font-semibold text-slate-800">
                            {formatDate(tx.transaction_date)}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            {formatDateTime(tx.created_at)}
                          </p>
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-xs font-semibold text-[#163B65]">
                            {tx.item?.item_code || '-'}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 font-semibold text-slate-900">
                          {tx.item?.name || '-'}
                        </td>
                        <td className="px-4 py-3.5">
                          {isIn ? (
                            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-[#16A34A]">
                              <ArrowDownToLine className="h-3 w-3" />
                              Barang Masuk
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-[#DC2626]">
                              <ArrowUpFromLine className="h-3 w-3" />
                              Barang Keluar
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-right font-bold">
                          <span className={isIn ? 'text-[#16A34A]' : 'text-[#DC2626]'}>
                            {isIn ? '+' : '-'}
                            {formatNumber(tx.quantity)} {tx.item?.unit || ''}
                          </span>
                        </td>
                        <td className="max-w-[220px] truncate px-4 py-3.5 text-xs text-slate-600">
                          {tx.purpose || tx.funding_source || tx.notes || '-'}
                        </td>
                        <td className="px-4 py-3.5 text-center">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              type="button"
                              onClick={() => setDetailTx(tx)}
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-blue-50 hover:text-[#2563EB]"
                              title="Lihat detail transaksi"
                            >
                              <Eye className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(tx)}
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-[#DC2626]"
                              title="Hapus transaksi"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-100 px-4 py-3.5 sm:flex-row sm:px-5">
              <p className="text-xs text-slate-500">
                Menampilkan {(safePage - 1) * PAGE_SIZE + 1}–
                {Math.min(safePage * PAGE_SIZE, filteredAndSorted.length)} dari{' '}
                {filteredAndSorted.length} transaksi
              </p>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="px-2 text-xs font-medium text-slate-600">
                  Hal {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Transaction Detail Modal */}
      {detailTx && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-[#163B65]">Detail Transaksi</h3>
              <button
                type="button"
                onClick={() => setDetailTx(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">ID Transaksi</span>
                <span className="font-mono text-xs text-slate-700">{detailTx.id}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Jenis</span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    detailTx.type === 'IN'
                      ? 'bg-emerald-50 text-[#16A34A]'
                      : 'bg-red-50 text-[#DC2626]'
                  }`}
                >
                  {detailTx.type === 'IN' ? 'Barang Masuk' : 'Barang Keluar'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Kode Barang</span>
                <span className="font-mono font-semibold text-[#163B65]">
                  {detailTx.item?.item_code || '-'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Nama Barang</span>
                <span className="font-semibold text-slate-900">
                  {detailTx.item?.name || '-'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Jumlah</span>
                <span className="font-bold text-slate-900">
                  {formatNumber(detailTx.quantity)} {detailTx.item?.unit || ''}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Tanggal Transaksi</span>
                <span className="font-medium text-slate-800">
                  {formatDate(detailTx.transaction_date)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Waktu Dicatat</span>
                <span className="text-xs text-slate-600">
                  {formatDateTime(detailTx.created_at)}
                </span>
              </div>
              {detailTx.type === 'IN' ? (
                <div className="flex justify-between">
                  <span className="text-slate-500">Sumber Dana</span>
                  <span className="font-medium text-slate-800">
                    {detailTx.funding_source || '-'}
                  </span>
                </div>
              ) : (
                <div className="flex justify-between">
                  <span className="text-slate-500">Tujuan Penggunaan</span>
                  <span className="font-medium text-slate-800">
                    {detailTx.purpose || '-'}
                  </span>
                </div>
              )}
              <div className="border-t border-slate-100 pt-3">
                <p className="text-xs text-slate-500">Keterangan</p>
                <p className="mt-1 text-slate-800">{detailTx.notes || '-'}</p>
              </div>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Hapus Riwayat Transaksi?"
        description={
          deleteTarget
            ? `Transaksi ${deleteTarget.type === 'IN' ? 'Barang Masuk' : 'Barang Keluar'} untuk "${
                deleteTarget.item?.name || '-'
              }" (${formatNumber(deleteTarget.quantity)} ${
                deleteTarget.item?.unit || ''
              }) akan dihapus dan sisa stok barang akan otomatis dihitung ulang.`
            : ''
        }
        confirmLabel="Ya, Hapus Transaksi"
        cancelLabel="Batal"
        variant="danger"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
