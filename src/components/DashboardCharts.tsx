'use client';

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { ConditionSummaryPoint, MonthlyChartPoint } from '@/types/database';

interface DashboardChartsProps {
  monthlySeries: MonthlyChartPoint[];
  conditionSummary: ConditionSummaryPoint[];
  loading: boolean;
}

export default function DashboardCharts({
  monthlySeries,
  conditionSummary,
  loading,
}: DashboardChartsProps) {
  if (loading) {
    return (
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <div className="h-80 animate-pulse rounded-2xl border border-slate-200 bg-white xl:col-span-2" />
        <div className="h-80 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        {/* Grafik Barang Masuk & Keluar */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs xl:col-span-2">
          <div className="mb-4">
            <h2 className="text-base font-bold text-[#163B65]">
              Grafik Barang Masuk &amp; Keluar
            </h2>
            <p className="text-xs text-slate-500">
              Perbandingan total barang masuk dan keluar selama 6 bulan terakhir
            </p>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlySeries} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 12, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 12, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                  allowDecimals={false}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #E2E8F0',
                    boxShadow: '0 10px 25px -5px rgb(0 0 0 / 0.1)',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar
                  dataKey="masuk"
                  name="Barang Masuk"
                  fill="#16A34A"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={36}
                />
                <Bar
                  dataKey="keluar"
                  name="Barang Keluar"
                  fill="#DC2626"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={36}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Ringkasan Kondisi Inventaris */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <div className="mb-4">
            <h2 className="text-base font-bold text-[#163B65]">
              Ringkasan Kondisi Inventaris
            </h2>
            <p className="text-xs text-slate-500">
              Proporsi kondisi barang aktif saat ini
            </p>
          </div>

          {conditionSummary.length === 0 ? (
            <div className="flex h-64 items-center justify-center text-xs text-slate-400">
              Belum ada data barang untuk diringkas.
            </div>
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={conditionSummary}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="45%"
                    innerRadius={55}
                    outerRadius={85}
                    paddingAngle={4}
                  >
                    {conditionSummary.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid #E2E8F0',
                      fontSize: '12px',
                    }}
                  />
                  <Legend
                    verticalAlign="bottom"
                    height={36}
                    wrapperStyle={{ fontSize: '12px' }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Grafik Pergerakan Stok Bulanan */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
        <div className="mb-4">
          <h2 className="text-base font-bold text-[#163B65]">
            Grafik Pergerakan Stok Bulanan
          </h2>
          <p className="text-xs text-slate-500">
            Tren total stok kumulatif dan selisih pergerakan bersih tiap bulan
          </p>
        </div>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={monthlySeries} margin={{ top: 8, right: 16, left: -10, bottom: 0 }}>
              <defs>
                <linearGradient id="stockGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#2563EB" stopOpacity={0.28} />
                  <stop offset="95%" stopColor="#2563EB" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 12, fill: '#64748B' }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 12, fill: '#64748B' }}
                axisLine={false}
                tickLine={false}
                allowDecimals={false}
              />
              <Tooltip
                contentStyle={{
                  borderRadius: '12px',
                  border: '1px solid #E2E8F0',
                  fontSize: '12px',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Area
                type="monotone"
                dataKey="kumulatifStok"
                name="Total Stok Kumulatif"
                stroke="#163B65"
                strokeWidth={2.5}
                fillOpacity={1}
                fill="url(#stockGradient)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
