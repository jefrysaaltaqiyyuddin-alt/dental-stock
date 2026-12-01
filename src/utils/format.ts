import type { StockStatus } from '@/types/database';

export function formatNumber(value: number | null | undefined): string {
  const num = typeof value === 'number' && !Number.isNaN(value) ? value : 0;
  return new Intl.NumberFormat('id-ID').format(num);
}

export function formatDate(dateStr: string | null | undefined): string {
  if (!dateStr) return '-';
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
}

export function formatDateTime(dateStr: string | null | undefined): string {
  if (!dateStr) return '-';
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(parsed);
}

export function getTodayISO(): string {
  const now = new Date();
  const offset = now.getTimezoneOffset();
  const local = new Date(now.getTime() - offset * 60 * 1000);
  return local.toISOString().split('T')[0];
}

export function getFirstDayOfMonthISO(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}-01`;
}

export function isDamagedCondition(condition: string | null | undefined): boolean {
  if (!condition) return false;
  const lower = condition.toLowerCase();
  return lower.includes('rusak') || lower.includes('perbaikan') || lower.includes('kadaluarsa');
}

export function getStockStatusLabel(status: StockStatus): string {
  switch (status) {
    case 'HABIS':
      return 'Stok Habis';
    case 'MENIPIS':
      return 'Stok Menipis';
    case 'AMAN':
    default:
      return 'Stok Aman';
  }
}

export function getStockStatusBadgeClass(status: StockStatus): string {
  switch (status) {
    case 'HABIS':
      return 'bg-red-50 text-red-700 border-red-200';
    case 'MENIPIS':
      return 'bg-amber-50 text-amber-700 border-amber-200';
    case 'AMAN':
    default:
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  }
}

export function getConditionBadgeClass(condition: string): string {
  const lower = (condition || '').toLowerCase();
  if (lower.includes('rusak berat') || lower === 'rusak') {
    return 'bg-red-50 text-red-700 border-red-200';
  }
  if (lower.includes('rusak ringan') || lower.includes('perbaikan')) {
    return 'bg-amber-50 text-amber-700 border-amber-200';
  }
  return 'bg-emerald-50 text-emerald-700 border-emerald-200';
}
