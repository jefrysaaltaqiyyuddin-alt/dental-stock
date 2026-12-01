'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  AlertTriangle,
  Bell,
  CheckCheck,
  CheckCircle2,
  PackageX,
  RefreshCw,
  Wrench,
} from 'lucide-react';
import {
  fetchNotifications,
  fetchProblematicItems,
  markAllNotificationsRead,
  markNotificationRead,
} from '@/services/notification';
import type { ItemWithStock, NotificationRecord } from '@/types/database';
import { formatDateTime } from '@/utils/format';

export default function NotificationMenu() {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [outOfStock, setOutOfStock] = useState<ItemWithStock[]>([]);
  const [lowStock, setLowStock] = useState<ItemWithStock[]>([]);
  const [damaged, setDamaged] = useState<ItemWithStock[]>([]);
  const [activeTab, setActiveTab] = useState<'masalah' | 'riwayat'>('masalah');
  const containerRef = useRef<HTMLDivElement>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [notifList, problemSummary] = await Promise.all([
        fetchNotifications(),
        fetchProblematicItems(),
      ]);
      setNotifications(notifList);
      setOutOfStock(problemSummary.outOfStock);
      setLowStock(problemSummary.lowStock);
      setDamaged(problemSummary.damaged);
    } catch {
      // Silently tolerate network glitch in dropdown polling
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Delay slightly so primary page data loads first without competing on slow networks
    const initialTimer = setTimeout(loadData, 1500);
    const interval = setInterval(loadData, 120000);
    return () => {
      clearTimeout(initialTimer);
      clearInterval(interval);
    };
  }, [loadData]);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const unreadCount = notifications.filter((n) => !n.is_read).length;
  const totalProblemCount = outOfStock.length + lowStock.length + damaged.length;
  const badgeCount = Math.max(unreadCount, totalProblemCount);

  async function handleMarkRead(id: string) {
    try {
      await markNotificationRead(id);
      setNotifications((prev) =>
        prev.map((item) => (item.id === id ? { ...item, is_read: true } : item))
      );
    } catch {
      // Ignore transient error
    }
  }

  async function handleMarkAllRead() {
    try {
      await markAllNotificationsRead();
      setNotifications((prev) => prev.map((item) => ({ ...item, is_read: true })));
    } catch {
      // Ignore transient error
    }
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) loadData();
        }}
        className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition-all hover:border-slate-300 hover:bg-slate-50 hover:text-[#163B65]"
        aria-label="Notifikasi stok dan kondisi barang"
      >
        <Bell className="h-5 w-5" />
        {badgeCount > 0 && (
          <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#DC2626] px-1 text-[10px] font-bold text-white ring-2 ring-white">
            {badgeCount > 99 ? '99+' : badgeCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-40 mt-2 w-[340px] max-w-[92vw] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl sm:w-[400px]">
          <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-4 py-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Notifikasi Inventaris</h3>
              <p className="text-xs text-slate-500">
                {totalProblemCount} barang butuh perhatian · {unreadCount} belum dibaca
              </p>
            </div>
            <button
              type="button"
              onClick={loadData}
              className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-white hover:text-[#163B65]"
              title="Muat ulang notifikasi"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>

          <div className="grid grid-cols-2 border-b border-slate-100 bg-white px-2 pt-2">
            <button
              type="button"
              onClick={() => setActiveTab('masalah')}
              className={`border-b-2 pb-2 text-xs font-semibold transition-colors ${
                activeTab === 'masalah'
                  ? 'border-[#163B65] text-[#163B65]'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              Barang Bermasalah ({totalProblemCount})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('riwayat')}
              className={`border-b-2 pb-2 text-xs font-semibold transition-colors ${
                activeTab === 'riwayat'
                  ? 'border-[#163B65] text-[#163B65]'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              Log Peringatan ({unreadCount})
            </button>
          </div>

          <div className="max-h-80 overflow-y-auto p-3">
            {activeTab === 'masalah' ? (
              totalProblemCount === 0 ? (
                <div className="flex flex-col items-center justify-center py-8 text-center">
                  <CheckCircle2 className="h-9 w-9 text-[#16A34A]" />
                  <p className="mt-2 text-sm font-medium text-slate-800">
                    Semua Inventaris Aman
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Tidak ada barang habis, stok menipis, atau kondisi rusak.
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {outOfStock.map((item) => (
                    <div
                      key={`habis-${item.id}`}
                      className="flex items-start gap-2.5 rounded-xl border border-red-100 bg-red-50/70 p-2.5"
                    >
                      <PackageX className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="truncate text-xs font-semibold text-red-900">
                            {item.name}
                          </p>
                          <span className="shrink-0 rounded-md bg-red-100 px-1.5 py-0.5 text-[10px] font-bold text-[#DC2626]">
                            HABIS
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-red-700">
                          Kode {item.item_code} · Sisa 0 {item.unit} (Min: {item.minimum_stock})
                        </p>
                      </div>
                    </div>
                  ))}

                  {lowStock.map((item) => (
                    <div
                      key={`menipis-${item.id}`}
                      className="flex items-start gap-2.5 rounded-xl border border-amber-100 bg-amber-50/70 p-2.5"
                    >
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#F59E0B]" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="truncate text-xs font-semibold text-amber-900">
                            {item.name}
                          </p>
                          <span className="shrink-0 rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                            MENIPIS
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-amber-800">
                          Kode {item.item_code} · Sisa {item.current_stock} {item.unit} (Min:{' '}
                          {item.minimum_stock})
                        </p>
                      </div>
                    </div>
                  ))}

                  {damaged.map((item) => (
                    <div
                      key={`rusak-${item.id}`}
                      className="flex items-start gap-2.5 rounded-xl border border-rose-100 bg-rose-50/60 p-2.5"
                    >
                      <Wrench className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="truncate text-xs font-semibold text-slate-900">
                            {item.name}
                          </p>
                          <span className="shrink-0 rounded-md bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-700">
                            {item.condition}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-slate-600">
                          Kode {item.item_code} · Sisa {item.current_stock} {item.unit}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )
            ) : notifications.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500">
                Belum ada riwayat log notifikasi.
              </div>
            ) : (
              <div className="space-y-2">
                {notifications.map((notif) => (
                  <button
                    key={notif.id}
                    type="button"
                    onClick={() => !notif.is_read && handleMarkRead(notif.id)}
                    className={`w-full rounded-xl border p-2.5 text-left transition-colors ${
                      notif.is_read
                        ? 'border-slate-100 bg-white text-slate-500'
                        : 'border-blue-100 bg-blue-50/50 text-slate-800 hover:bg-blue-50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <AlertCircle
                          className={`h-3.5 w-3.5 shrink-0 ${
                            notif.is_read ? 'text-slate-400' : 'text-[#2563EB]'
                          }`}
                        />
                        <p className="text-xs font-semibold">{notif.title}</p>
                      </div>
                      {!notif.is_read && (
                        <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#2563EB]" />
                      )}
                    </div>
                    <p className="mt-1 text-[11px] leading-relaxed">{notif.message}</p>
                    <p className="mt-1 text-[10px] text-slate-400">
                      {formatDateTime(notif.created_at)}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/60 px-4 py-2.5">
            {unreadCount > 0 ? (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2563EB] hover:underline"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                Tandai semua dibaca
              </button>
            ) : (
              <span className="text-[11px] text-slate-400">Status terpantau otomatis</span>
            )}
            <Link
              href="/pengaturan"
              onClick={() => setOpen(false)}
              className="text-xs font-semibold text-[#163B65] hover:underline"
            >
              Atur Batas Minimum →
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
