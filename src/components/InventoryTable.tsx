'use client';

import { useMemo, useState } from 'react';
import {
  Archive,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Eye,
  PackageOpen,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import type { ItemWithStock } from '@/types/database';
import {
  formatNumber,
  getConditionBadgeClass,
  getStockStatusBadgeClass,
  getStockStatusLabel,
} from '@/utils/format';

export type SortField =
  | 'name'
  | 'item_code'
  | 'initial_stock'
  | 'total_in'
  | 'total_out'
  | 'current_stock'
  | 'condition'
  | 'funding_source';

interface InventoryTableProps {
  items: ItemWithStock[];
  loading: boolean;
  showArchived?: boolean;
  onViewDetail: (item: ItemWithStock) => void;
  onEdit: (item: ItemWithStock) => void;
  onArchive: (item: ItemWithStock) => void;
  onDeletePermanent: (item: ItemWithStock) => void;
  onRestore?: (item: ItemWithStock) => void;
}

const ITEMS_PER_PAGE = 10;

export default function InventoryTable({
  items,
  loading,
  showArchived = false,
  onViewDetail,
  onEdit,
  onArchive,
  onDeletePermanent,
  onRestore,
}: InventoryTableProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [conditionFilter, setConditionFilter] = useState('ALL');
  const [fundingFilter, setFundingFilter] = useState('ALL');
  const [sortField, setSortField] = useState<SortField>('name');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);

  const conditionOptions = useMemo(() => {
    const set = new Set<string>();
    items.forEach((item) => {
      if (item.condition) set.add(item.condition);
    });
    return Array.from(set).sort();
  }, [items]);

  const fundingOptions = useMemo(() => {
    const set = new Set<string>();
    items.forEach((item) => {
      if (item.funding_source && item.funding_source !== '-') set.add(item.funding_source);
    });
    return Array.from(set).sort();
  }, [items]);

  const filteredAndSorted = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = items.filter((item) => {
      const matchesSearch =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.item_code.toLowerCase().includes(q);
      const matchesCondition =
        conditionFilter === 'ALL' || item.condition === conditionFilter;
      const matchesFunding =
        fundingFilter === 'ALL' || item.funding_source === fundingFilter;
      return matchesSearch && matchesCondition && matchesFunding;
    });

    return [...filtered].sort((a, b) => {
      const dir = sortDir === 'asc' ? 1 : -1;
      const valA = a[sortField];
      const valB = b[sortField];

      if (typeof valA === 'number' && typeof valB === 'number') {
        return (valA - valB) * dir;
      }
      return String(valA || '').localeCompare(String(valB || ''), 'id') * dir;
    });
  }, [items, searchQuery, conditionFilter, fundingFilter, sortField, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filteredAndSorted.length / ITEMS_PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const paginatedItems = filteredAndSorted.slice(
    (safePage - 1) * ITEMS_PER_PAGE,
    safePage * ITEMS_PER_PAGE
  );

  function handleSort(field: SortField) {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir('asc');
    }
    setPage(1);
  }

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white shadow-xs">
      {/* Search & Filters */}
      <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 lg:max-w-md">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Cari nama alat/bahan atau kode barang..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2.5 pr-4 pl-10 text-sm text-slate-800 transition-colors outline-none focus:border-[#2563EB] focus:bg-white focus:ring-2 focus:ring-[#2563EB]/15"
          />
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <select
            value={conditionFilter}
            onChange={(e) => {
              setConditionFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-700 outline-none focus:border-[#2563EB]"
          >
            <option value="ALL">Semua Kondisi</option>
            {conditionOptions.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={fundingFilter}
            onChange={(e) => {
              setFundingFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-700 outline-none focus:border-[#2563EB]"
          >
            <option value="ALL">Semua Sumber Dana</option>
            {fundingOptions.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Loading / Empty / Data */}
      {loading ? (
        <div className="space-y-3 p-6">
          {[1, 2, 3, 4, 5].map((idx) => (
            <div key={idx} className="h-12 w-full animate-pulse rounded-xl bg-slate-100" />
          ))}
        </div>
      ) : filteredAndSorted.length === 0 ? (
        <div className="flex flex-col items-center justify-center px-4 py-14 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
            <PackageOpen className="h-7 w-7" />
          </div>
          <p className="mt-3 text-base font-semibold text-slate-800">
            Data inventaris tidak ditemukan
          </p>
          <p className="mt-1 max-w-sm text-sm text-slate-500">
            {items.length === 0
              ? 'Belum ada data barang tersimpan. Tambahkan barang baru atau import dari file Excel.'
              : 'Tidak ada barang yang cocok dengan pencarian atau filter yang dipilih.'}
          </p>
        </div>
      ) : (
        <>
          {/* Desktop & Tablet Horizontal Table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[1120px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold tracking-wider text-slate-600 uppercase">
                  <th className="px-4 py-3.5 text-center">No</th>
                  <th className="px-4 py-3.5">
                    <button
                      type="button"
                      onClick={() => handleSort('name')}
                      className="inline-flex items-center gap-1 hover:text-[#163B65]"
                    >
                      Nama Alat/Bahan
                      <ArrowUpDown className="h-3.5 w-3.5" />
                    </button>
                  </th>
                  <th className="px-4 py-3.5">
                    <button
                      type="button"
                      onClick={() => handleSort('item_code')}
                      className="inline-flex items-center gap-1 hover:text-[#163B65]"
                    >
                      Kode Barang
                      <ArrowUpDown className="h-3.5 w-3.5" />
                    </button>
                  </th>
                  <th className="px-4 py-3.5">Satuan</th>
                  <th className="px-4 py-3.5 text-right">
                    <button
                      type="button"
                      onClick={() => handleSort('initial_stock')}
                      className="inline-flex items-center gap-1 hover:text-[#163B65]"
                    >
                      Jumlah Awal
                      <ArrowUpDown className="h-3.5 w-3.5" />
                    </button>
                  </th>
                  <th className="px-4 py-3.5 text-right">
                    <button
                      type="button"
                      onClick={() => handleSort('total_in')}
                      className="inline-flex items-center gap-1 hover:text-[#163B65]"
                    >
                      Masuk
                      <ArrowUpDown className="h-3.5 w-3.5" />
                    </button>
                  </th>
                  <th className="px-4 py-3.5 text-right">
                    <button
                      type="button"
                      onClick={() => handleSort('total_out')}
                      className="inline-flex items-center gap-1 hover:text-[#163B65]"
                    >
                      Keluar
                      <ArrowUpDown className="h-3.5 w-3.5" />
                    </button>
                  </th>
                  <th className="px-4 py-3.5 text-right">
                    <button
                      type="button"
                      onClick={() => handleSort('current_stock')}
                      className="inline-flex items-center gap-1 hover:text-[#163B65]"
                    >
                      Sisa
                      <ArrowUpDown className="h-3.5 w-3.5" />
                    </button>
                  </th>
                  <th className="px-4 py-3.5">
                    <button
                      type="button"
                      onClick={() => handleSort('condition')}
                      className="inline-flex items-center gap-1 hover:text-[#163B65]"
                    >
                      Kondisi
                      <ArrowUpDown className="h-3.5 w-3.5" />
                    </button>
                  </th>
                  <th className="px-4 py-3.5">
                    <button
                      type="button"
                      onClick={() => handleSort('funding_source')}
                      className="inline-flex items-center gap-1 hover:text-[#163B65]"
                    >
                      Sumber Dana
                      <ArrowUpDown className="h-3.5 w-3.5" />
                    </button>
                  </th>
                  <th className="px-4 py-3.5">Keterangan</th>
                  <th className="px-4 py-3.5 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginatedItems.map((item, idx) => {
                  const rowNum = (safePage - 1) * ITEMS_PER_PAGE + idx + 1;
                  return (
                    <tr
                      key={item.id}
                      className="transition-colors hover:bg-slate-50/90"
                    >
                      <td className="px-4 py-3.5 text-center text-xs font-medium text-slate-500">
                        {rowNum}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-slate-900">{item.name}</div>
                        <span
                          className={`mt-1 inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold ${getStockStatusBadgeClass(
                            item.stock_status
                          )}`}
                        >
                          {getStockStatusLabel(item.stock_status)}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-xs font-semibold text-[#163B65]">
                          {item.item_code}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-slate-600">{item.unit}</td>
                      <td className="px-4 py-3.5 text-right font-medium text-slate-700">
                        {formatNumber(item.initial_stock)}
                      </td>
                      <td className="px-4 py-3.5 text-right font-medium text-[#16A34A]">
                        +{formatNumber(item.total_in)}
                      </td>
                      <td className="px-4 py-3.5 text-right font-medium text-[#DC2626]">
                        -{formatNumber(item.total_out)}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <span className="font-bold text-slate-900">
                          {formatNumber(item.current_stock)}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${getConditionBadgeClass(
                            item.condition
                          )}`}
                        >
                          {item.condition}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-slate-600">
                        {item.funding_source || '-'}
                      </td>
                      <td className="max-w-[180px] truncate px-4 py-3.5 text-xs text-slate-500">
                        {item.description || '-'}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={() => onViewDetail(item)}
                            className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-blue-50 hover:text-[#2563EB]"
                            title="Detail barang"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onEdit(item)}
                            className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-amber-50 hover:text-[#F59E0B]"
                            title="Edit barang"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          {showArchived && onRestore ? (
                            <button
                              type="button"
                              onClick={() => onRestore(item)}
                              className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-emerald-50 hover:text-[#16A34A]"
                              title="Aktifkan kembali"
                            >
                              <RotateCcw className="h-4 w-4" />
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onArchive(item)}
                              className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-amber-50 hover:text-[#F59E0B]"
                              title="Arsipkan barang"
                            >
                              <Archive className="h-4 w-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onDeletePermanent(item)}
                            className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-red-50 hover:text-[#DC2626]"
                            title="Hapus permanen"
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

          {/* Mobile Card List */}
          <div className="divide-y divide-slate-100 md:hidden">
            {paginatedItems.map((item, idx) => {
              const rowNum = (safePage - 1) * ITEMS_PER_PAGE + idx + 1;
              return (
                <div key={item.id} className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-slate-400">
                          #{rowNum}
                        </span>
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-[#163B65]">
                          {item.item_code}
                        </span>
                      </div>
                      <h3 className="mt-1 font-semibold text-slate-900">{item.name}</h3>
                    </div>
                    <span
                      className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getStockStatusBadgeClass(
                        item.stock_status
                      )}`}
                    >
                      {getStockStatusLabel(item.stock_status)}
                    </span>
                  </div>

                  <div className="grid grid-cols-4 gap-2 rounded-xl bg-slate-50 p-2.5 text-center text-xs">
                    <div>
                      <p className="text-[10px] text-slate-500">Awal</p>
                      <p className="font-semibold text-slate-800">
                        {formatNumber(item.initial_stock)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-500">Masuk</p>
                      <p className="font-semibold text-[#16A34A]">
                        +{formatNumber(item.total_in)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-500">Keluar</p>
                      <p className="font-semibold text-[#DC2626]">
                        -{formatNumber(item.total_out)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-500">Sisa</p>
                      <p className="font-bold text-[#163B65]">
                        {formatNumber(item.current_stock)} {item.unit}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-full border px-2 py-0.5 font-semibold ${getConditionBadgeClass(
                          item.condition
                        )}`}
                      >
                        {item.condition}
                      </span>
                      <span>Dana: {item.funding_source || '-'}</span>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onViewDetail(item)}
                        className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700"
                      >
                        Detail
                      </button>
                      <button
                        type="button"
                        onClick={() => onEdit(item)}
                        className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700"
                      >
                        Edit
                      </button>
                      {showArchived && onRestore ? (
                        <button
                          type="button"
                          onClick={() => onRestore(item)}
                          className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-medium text-[#16A34A]"
                        >
                          Pulihkan
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onArchive(item)}
                          className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-700"
                        >
                          Arsip
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onDeletePermanent(item)}
                        className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-medium text-[#DC2626]"
                      >
                        Hapus
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Pagination */}
          <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-100 px-4 py-3.5 sm:flex-row sm:px-5">
            <p className="text-xs text-slate-500">
              Menampilkan{' '}
              <span className="font-semibold text-slate-700">
                {(safePage - 1) * ITEMS_PER_PAGE + 1}
              </span>
              –
              <span className="font-semibold text-slate-700">
                {Math.min(safePage * ITEMS_PER_PAGE, filteredAndSorted.length)}
              </span>{' '}
              dari{' '}
              <span className="font-semibold text-slate-700">
                {filteredAndSorted.length}
              </span>{' '}
              barang
            </p>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition-colors hover:bg-slate-50 disabled:opacity-40"
                aria-label="Halaman sebelumnya"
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
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition-colors hover:bg-slate-50 disabled:opacity-40"
                aria-label="Halaman berikutnya"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
