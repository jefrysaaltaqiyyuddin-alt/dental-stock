'use client';

import type { LucideIcon } from 'lucide-react';

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
  tone?: 'navy' | 'blue' | 'green' | 'orange' | 'red';
  loading?: boolean;
}

const TONE_MAP = {
  navy: {
    iconBg: 'bg-[#163B65]/10 text-[#163B65]',
    accent: 'border-t-[#163B65]',
    badge: 'bg-[#163B65]/10 text-[#163B65]',
  },
  blue: {
    iconBg: 'bg-[#2563EB]/10 text-[#2563EB]',
    accent: 'border-t-[#2563EB]',
    badge: 'bg-blue-50 text-[#2563EB]',
  },
  green: {
    iconBg: 'bg-[#16A34A]/10 text-[#16A34A]',
    accent: 'border-t-[#16A34A]',
    badge: 'bg-emerald-50 text-[#16A34A]',
  },
  orange: {
    iconBg: 'bg-[#F59E0B]/15 text-[#D97706]',
    accent: 'border-t-[#F59E0B]',
    badge: 'bg-amber-50 text-amber-700',
  },
  red: {
    iconBg: 'bg-[#DC2626]/10 text-[#DC2626]',
    accent: 'border-t-[#DC2626]',
    badge: 'bg-red-50 text-[#DC2626]',
  },
};

export default function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  tone = 'navy',
  loading = false,
}: StatCardProps) {
  const styles = TONE_MAP[tone];

  return (
    <div className="group rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
            {title}
          </p>
          {loading ? (
            <div className="mt-3 h-8 w-24 animate-pulse rounded-lg bg-slate-100" />
          ) : (
            <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              {value}
            </p>
          )}
          {subtitle && (
            <p className="mt-1.5 truncate text-xs text-slate-500">{subtitle}</p>
          )}
        </div>
        <div
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105 ${styles.iconBg}`}
        >
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </div>
  );
}
