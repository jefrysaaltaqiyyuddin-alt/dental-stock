'use client';

import { usePathname } from 'next/navigation';
import { Menu, ShieldCheck } from 'lucide-react';
import NotificationMenu from '@/components/NotificationMenu';
import type { Profile } from '@/types/database';

interface NavbarProps {
  profile: Profile;
  onOpenMobileSidebar: () => void;
}

const ROUTE_TITLES: Record<string, { title: string; subtitle: string }> = {
  '/dashboard': {
    title: 'Dashboard',
    subtitle: 'Ringkasan stok, pergerakan barang, dan status inventaris kesehatan gigi',
  },
  '/inventaris': {
    title: 'Data Inventaris',
    subtitle: 'Kelola master data alat dan bahan kesehatan gigi serta import Excel',
  },
  '/barang-masuk': {
    title: 'Barang Masuk',
    subtitle: 'Catat penerimaan stok baru alat dan bahan kesehatan gigi',
  },
  '/barang-keluar': {
    title: 'Barang Keluar',
    subtitle: 'Catat pemakaian atau distribusi alat dan bahan keluar inventaris',
  },
  '/riwayat': {
    title: 'Riwayat Transaksi',
    subtitle: 'Log lengkap seluruh mutasi barang masuk dan keluar yang tercatat',
  },
  '/laporan': {
    title: 'Laporan Inventaris',
    subtitle: 'Preview, cetak, dan ekspor laporan resmi ke Excel (.xlsx) & PDF',
  },
  '/pengaturan': {
    title: 'Pengaturan Sistem',
    subtitle: 'Atur profil pengguna, batas minimum stok, dan informasi koneksi Supabase',
  },
};

export default function Navbar({ profile, onOpenMobileSidebar }: NavbarProps) {
  const pathname = usePathname();
  const matched =
    Object.entries(ROUTE_TITLES).find(
      ([prefix]) => pathname === prefix || pathname.startsWith(`${prefix}/`)
    )?.[1] || {
      title: 'DentalStock',
      subtitle: 'Sistem Informasi Manajemen Inventaris Kesehatan Gigi',
    };

  return (
    <header className="no-print sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
      <div className="flex h-16 items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 lg:hidden"
            aria-label="Buka navigasi"
          >
            <Menu className="h-5 w-5" />
          </button>

          <div className="min-w-0">
            <h1 className="truncate text-base font-bold text-[#163B65] sm:text-lg">
              {matched.title}
            </h1>
            <p className="hidden truncate text-xs text-slate-500 sm:block">
              {matched.subtitle}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 sm:gap-3">
          <NotificationMenu />

          <div className="hidden items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-1.5 sm:flex">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#163B65] text-white">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <div className="leading-tight">
              <p className="text-xs font-semibold text-slate-800">
                {profile.full_name || 'Administrator'}
              </p>
              <p className="text-[10px] font-medium text-slate-500 uppercase">
                {profile.role || 'admin'}
              </p>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
