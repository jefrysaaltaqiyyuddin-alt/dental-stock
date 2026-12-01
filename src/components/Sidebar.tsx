'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  FileBarChart2,
  History,
  LayoutDashboard,
  LogOut,
  Settings,
  X,
} from 'lucide-react';
import type { Profile } from '@/types/database';

interface SidebarProps {
  profile: Profile;
  collapsed: boolean;
  mobileOpen: boolean;
  onToggleCollapse: () => void;
  onCloseMobile: () => void;
  onLogout: () => void;
  loggingOut: boolean;
}

const MENU_ITEMS = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/inventaris', label: 'Data Inventaris', icon: ClipboardList },
  { href: '/barang-masuk', label: 'Barang Masuk', icon: ArrowDownToLine },
  { href: '/barang-keluar', label: 'Barang Keluar', icon: ArrowUpFromLine },
  { href: '/riwayat', label: 'Riwayat Transaksi', icon: History },
  { href: '/laporan', label: 'Laporan', icon: FileBarChart2 },
  { href: '/pengaturan', label: 'Pengaturan', icon: Settings },
];

export default function Sidebar({
  profile,
  collapsed,
  mobileOpen,
  onToggleCollapse,
  onCloseMobile,
  onLogout,
  loggingOut,
}: SidebarProps) {
  const pathname = usePathname();

  const initials = (profile.full_name || profile.email || 'A')
    .split(' ')
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');

  const renderContent = (isMobile: boolean) => {
    const isCompact = !isMobile && collapsed;

    return (
      <div className="flex h-full flex-col bg-[#163B65] text-white select-none">
        {/* Brand Header */}
        <div
          className={`flex h-16 items-center border-b border-white/10 px-4 ${
            isCompact ? 'justify-center' : 'justify-between'
          }`}
        >
          <Link
            href="/dashboard"
            onClick={isMobile ? onCloseMobile : undefined}
            className="flex items-center gap-3 overflow-hidden"
          >
            <Image
              src="/icons/dentalstock-logo.svg"
              alt="Logo DentalStock"
              width={36}
              height={36}
              className="h-9 w-9 shrink-0 rounded-xl shadow-xs"
            />
            {!isCompact && (
              <div className="min-w-0">
                <p className="truncate text-base font-bold tracking-tight text-white">
                  DentalStock
                </p>
                <p className="truncate text-[11px] font-medium text-blue-200/80">
                  Inventaris Alat & Bahan Gigi
                </p>
              </div>
            )}
          </Link>

          {isMobile ? (
            <button
              type="button"
              onClick={onCloseMobile}
              className="rounded-lg p-1.5 text-blue-100 hover:bg-white/10"
              aria-label="Tutup menu"
            >
              <X className="h-5 w-5" />
            </button>
          ) : (
            !isCompact && (
              <button
                type="button"
                onClick={onToggleCollapse}
                className="rounded-lg p-1.5 text-blue-100/80 transition-colors hover:bg-white/10 hover:text-white"
                title="Ciutkan sidebar"
                aria-label="Ciutkan sidebar"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
            )
          )}
        </div>

        {isCompact && !isMobile && (
          <div className="flex justify-center border-b border-white/10 py-2">
            <button
              type="button"
              onClick={onToggleCollapse}
              className="rounded-lg p-1.5 text-blue-100/80 transition-colors hover:bg-white/10 hover:text-white"
              title="Perluas sidebar"
              aria-label="Perluas sidebar"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Navigation Links */}
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {!isCompact && (
            <p className="mb-2 px-3 text-[10px] font-semibold tracking-wider text-blue-200/60 uppercase">
              Menu Utama
            </p>
          )}
          {MENU_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive =
              pathname === item.href || pathname.startsWith(`${item.href}/`);

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={isMobile ? onCloseMobile : undefined}
                title={isCompact ? item.label : undefined}
                className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-150 ${
                  isCompact ? 'justify-center' : ''
                } ${
                  isActive
                    ? 'bg-[#2563EB] text-white shadow-sm'
                    : 'text-blue-100/85 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon
                  className={`h-5 w-5 shrink-0 transition-transform duration-150 ${
                    isActive ? 'text-white' : 'text-blue-200/80 group-hover:scale-105 group-hover:text-white'
                  }`}
                />
                {!isCompact && <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        {/* User Info & Logout */}
        <div className="border-t border-white/10 p-3">
          {!isCompact && (
            <div className="mb-2 flex items-center gap-3 rounded-xl bg-white/8 px-3 py-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#2563EB] text-xs font-bold text-white">
                {initials || 'AD'}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-white">
                  {profile.full_name || 'Administrator'}
                </p>
                <p className="truncate text-[11px] text-blue-200/80">
                  {profile.id === 'public-admin' ? 'Akses Langsung (Tanpa Login)' : profile.email}
                </p>
              </div>
            </div>
          )}

          {profile.id !== 'public-admin' && (
            <button
              type="button"
              onClick={onLogout}
              disabled={loggingOut}
              title={isCompact ? 'Keluar / Logout' : undefined}
              className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-red-200 transition-colors hover:bg-red-500/20 hover:text-white disabled:opacity-50 ${
                isCompact ? 'justify-center' : ''
              }`}
            >
              <LogOut className="h-4 w-4 shrink-0" />
              {!isCompact && <span>{loggingOut ? 'Keluar...' : 'Logout'}</span>}
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={`no-print hidden shrink-0 transition-all duration-200 lg:block ${
          collapsed ? 'w-20' : 'w-68'
        }`}
      >
        <div className="sticky top-0 h-screen">{renderContent(false)}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 h-full w-72 max-w-[85vw] shadow-2xl">
            {renderContent(true)}
          </aside>
        </div>
      )}
    </>
  );
}
