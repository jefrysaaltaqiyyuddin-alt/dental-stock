'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  AlertTriangle,
  ArrowDownToLine,
  ArrowUpFromLine,
  Boxes,
  CheckCircle2,
  Package,
  RefreshCw,
  Wrench,
} from 'lucide-react';
import DashboardCharts from '@/components/DashboardCharts';
import StatCard from '@/components/StatCard';
import { invalidateCache } from '@/lib/cache';
import { fetchDashboardBundle } from '@/services/transaction';
import type {
  ConditionSummaryPoint,
  DashboardStats,
  ItemWithStock,
  MonthlyChartPoint,
  TransactionWithItem,
} from '@/types/database';
import {
  formatDate,
  formatNumber,
  getConditionBadgeClass,
  getStockStatusBadgeClass,
  getStockStatusLabel,
} from '@/utils/format';

const EMPTY_STATS: DashboardStats = {
  totalItemTypes: 0,
  totalStockUnits: 0,
  monthlyIncoming: 0,
  monthlyOutgoing: 0,
  lowStockCount: 0,
  damagedCount: 0,
};

export default function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats>(EMPTY_STATS);
  const [monthlySeries, setMonthlySeries] = useState<MonthlyChartPoint[]>([]);
  const [conditionSummary, setConditionSummary] = useState<ConditionSummaryPoint[]>([]);
  const [recentTransactions, setRecentTransactions] = useState<TransactionWithItem[]>([]);
  const [lowStockItems, setLowStockItems] = useState<ItemWithStock[]>([]);
  const [damagedItems, setDamagedItems] = useState<ItemWithStock[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchDashboardBundle();
      setStats(data.stats);
      setMonthlySeries(data.monthlySeries);
      setConditionSummary(data.conditionSummary);
      setRecentTransactions(data.recentTransactions);
      setLowStockItems(data.lowStockItems);
      setDamagedItems(data.damagedItems);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal memuat data dashboard dari Supabase.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-[#163B65]">Ringkasan Inventaris</h2>
          <p className="text-xs text-slate-500">
            Seluruh metrik dihitung langsung secara real-time dari database Supabase.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              invalidateCache();
              loadDashboard();
            }}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Segarkan
          </button>
          <Link
            href="/barang-masuk"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#16A34A] px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-emerald-700"
          >
            <ArrowDownToLine className="h-3.5 w-3.5" />
            Catat Masuk
          </Link>
          <Link
            href="/barang-keluar"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-blue-700"
          >
            <ArrowUpFromLine className="h-3.5 w-3.5" />
            Catat Keluar
          </Link>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-[#DC2626]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* 6 Statistik Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          title="Total Jenis Barang"
          value={formatNumber(stats.totalItemTypes)}
          subtitle="Item alat & bahan aktif terdaftar"
          icon={Package}
          tone="navy"
          loading={loading}
        />
        <StatCard
          title="Total Jumlah Stok"
          value={formatNumber(stats.totalStockUnits)}
          subtitle="Akumulasi sisa stok seluruh barang"
          icon={Boxes}
          tone="blue"
          loading={loading}
        />
        <StatCard
          title="Barang Masuk Bulan Ini"
          value={`+${formatNumber(stats.monthlyIncoming)}`}
          subtitle="Total unit diterima bulan berjalan"
          icon={ArrowDownToLine}
          tone="green"
          loading={loading}
        />
        <StatCard
          title="Barang Keluar Bulan Ini"
          value={`-${formatNumber(stats.monthlyOutgoing)}`}
          subtitle="Total unit digunakan bulan berjalan"
          icon={ArrowUpFromLine}
          tone="red"
          loading={loading}
        />
        <StatCard
          title="Barang dengan Stok Menipis"
          value={formatNumber(stats.lowStockCount)}
          subtitle="Stok <= batas minimum atau habis"
          icon={AlertTriangle}
          tone="orange"
          loading={loading}
        />
        <StatCard
          title="Barang dengan Kondisi Rusak"
          value={formatNumber(stats.damagedCount)}
          subtitle="Perlu pengecekan / penggantian"
          icon={Wrench}
          tone="red"
          loading={loading}
        />
      </div>

      {/* Charts */}
      <DashboardCharts
        monthlySeries={monthlySeries}
        conditionSummary={conditionSummary}
        loading={loading}
      />

      {/* Bottom 3 Sections */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Aktivitas Transaksi Terbaru */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs lg:col-span-1">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-[#163B65]">
                Aktivitas Transaksi Terbaru
              </h3>
              <p className="text-[11px] text-slate-500">8 pencatatan mutasi terakhir</p>
            </div>
            <Link
              href="/riwayat"
              className="text-xs font-semibold text-[#2563EB] hover:underline"
            >
              Semua →
            </Link>
          </div>

          {loading ? (
            <div className="space-y-2.5">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-14 animate-pulse rounded-xl bg-slate-100" />
              ))}
            </div>
          ) : recentTransactions.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-xs text-slate-500">
              Belum ada aktivitas transaksi.
            </p>
          ) : (
            <div className="space-y-2.5">
              {recentTransactions.map((tx) => (
                <div
                  key={tx.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/50 px-3.5 py-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-slate-900">
                      {tx.item?.name || 'Barang'}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {tx.item?.item_code || '-'} · {formatDate(tx.transaction_date)}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${
                      tx.type === 'IN'
                        ? 'bg-emerald-50 text-[#16A34A]'
                        : 'bg-red-50 text-[#DC2626]'
                    }`}
                  >
                    {tx.type === 'IN' ? '+' : '-'}
                    {formatNumber(tx.quantity)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Daftar Barang dengan Stok Menipis */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs lg:col-span-1">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-[#163B65]">
                Daftar Barang Stok Menipis
              </h3>
              <p className="text-[11px] text-slate-500">
                Stok di bawah atau sama dengan batas minimum
              </p>
            </div>
            <Link
              href="/inventaris"
              className="text-xs font-semibold text-[#2563EB] hover:underline"
            >
              Kelola →
            </Link>
          </div>

          {loading ? (
            <div className="space-y-2.5">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-14 animate-pulse rounded-xl bg-slate-100" />
              ))}
            </div>
          ) : lowStockItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 py-8 text-center">
              <CheckCircle2 className="h-7 w-7 text-[#16A34A]" />
              <p className="mt-2 text-xs font-medium text-slate-600">
                Semua stok berada di atas batas minimum.
              </p>
            </div>
          ) : (
            <div className="max-h-80 space-y-2.5 overflow-y-auto pr-1">
              {lowStockItems.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-amber-100 bg-amber-50/40 px-3.5 py-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-slate-900">
                      {item.name}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {item.item_code} · Min: {formatNumber(item.minimum_stock)} {item.unit}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-bold text-slate-900">
                      {formatNumber(item.current_stock)} {item.unit}
                    </p>
                    <span
                      className={`mt-0.5 inline-block rounded-full border px-2 py-0.5 text-[10px] font-semibold ${getStockStatusBadgeClass(
                        item.stock_status
                      )}`}
                    >
                      {getStockStatusLabel(item.stock_status)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Daftar Barang dengan Kondisi Rusak */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs lg:col-span-1">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-[#163B65]">
                Daftar Barang Kondisi Rusak
              </h3>
              <p className="text-[11px] text-slate-500">
                Alat/bahan dengan catatan kerusakan
              </p>
            </div>
            <Link
              href="/laporan"
              className="text-xs font-semibold text-[#2563EB] hover:underline"
            >
              Laporan →
            </Link>
          </div>

          {loading ? (
            <div className="space-y-2.5">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-14 animate-pulse rounded-xl bg-slate-100" />
              ))}
            </div>
          ) : damagedItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 py-8 text-center">
              <CheckCircle2 className="h-7 w-7 text-[#16A34A]" />
              <p className="mt-2 text-xs font-medium text-slate-600">
                Tidak ada barang dengan kondisi rusak.
              </p>
            </div>
          ) : (
            <div className="max-h-80 space-y-2.5 overflow-y-auto pr-1">
              {damagedItems.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-red-100 bg-red-50/40 px-3.5 py-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-slate-900">
                      {item.name}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] text-slate-500">
                      {item.item_code} · Sisa {formatNumber(item.current_stock)} {item.unit}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${getConditionBadgeClass(
                      item.condition
                    )}`}
                  >
                    {item.condition}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
