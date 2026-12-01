'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Eye,
  FileBarChart2,
  FileSpreadsheet,
  FileText,
  Loader2,
  Printer,
  RefreshCw,
} from 'lucide-react';
import {
  generateReportData,
  type GeneratedReport,
  type ReportType,
} from '@/services/report';
import { exportRowsToExcel, exportRowsToPDF } from '@/utils/export';

const REPORT_TYPES: Array<{ value: ReportType; label: string; description: string }> = [
  {
    value: 'all_inventory',
    label: 'Laporan Semua Inventaris',
    description: 'Rekap lengkap Awal, Masuk, Keluar, Sisa, Kondisi & Sumber Dana',
  },
  {
    value: 'incoming',
    label: 'Laporan Barang Masuk',
    description: 'Daftar seluruh penerimaan stok berdasarkan rentang tanggal',
  },
  {
    value: 'outgoing',
    label: 'Laporan Barang Keluar',
    description: 'Daftar pemakaian dan distribusi barang keluar berdasarkan periode',
  },
  {
    value: 'current_stock',
    label: 'Laporan Stok Saat Ini',
    description: 'Posisi stok terkini dibandingkan dengan batas minimum stok',
  },
  {
    value: 'condition',
    label: 'Laporan Kondisi Barang',
    description: 'Evaluasi kondisi alat & bahan (Baik, Rusak Ringan, Rusak Berat)',
  },
];

export default function LaporanPage() {
  const [reportType, setReportType] = useState<ReportType>('all_inventory');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [itemName, setItemName] = useState('');
  const [condition, setCondition] = useState('ALL');

  const [report, setReport] = useState<GeneratedReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showPreviewModal, setShowPreviewModal] = useState(false);

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await generateReportData({
        type: reportType,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        itemName: itemName || undefined,
        condition,
      });
      setReport(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyusun laporan.');
    } finally {
      setLoading(false);
    }
  }, [reportType, startDate, endDate, itemName, condition]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  function handleExportExcel() {
    if (!report) return;
    exportRowsToExcel(
      report.title,
      `dentalstock_${reportType}_${new Date().toISOString().slice(0, 10)}.xlsx`,
      report.columns,
      report.rows
    );
  }

  function handleExportPDF() {
    if (!report) return;
    exportRowsToPDF(
      report.title,
      report.subtitle,
      `dentalstock_${reportType}_${new Date().toISOString().slice(0, 10)}.pdf`,
      report.columns,
      report.rows
    );
  }

  function handlePrint() {
    window.print();
  }

  const isTransactionReport = reportType === 'incoming' || reportType === 'outgoing';

  return (
    <div className="space-y-5">
      {/* Header & Export Actions */}
      <div className="no-print flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-[#163B65]">Laporan Inventaris</h2>
          <p className="text-xs text-slate-500">
            Susun, pratinjau, cetak, dan ekspor laporan administrasi inventaris DentalStock.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowPreviewModal(true)}
            disabled={!report || loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <Eye className="h-3.5 w-3.5" />
            Preview Cetak
          </button>

          <button
            type="button"
            onClick={handlePrint}
            disabled={!report || loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <Printer className="h-3.5 w-3.5" />
            Cetak
          </button>

          <button
            type="button"
            onClick={handleExportExcel}
            disabled={!report || loading || report.rows.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#16A34A] px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700 disabled:opacity-50"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            Export Excel (.xlsx)
          </button>

          <button
            type="button"
            onClick={handleExportPDF}
            disabled={!report || loading || report.rows.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#DC2626] px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-red-700 disabled:opacity-50"
          >
            <FileText className="h-3.5 w-3.5" />
            Export PDF
          </button>
        </div>
      </div>

      {/* Report Type Selector & Filters */}
      <div className="no-print rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs space-y-4">
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          {REPORT_TYPES.map((rt) => {
            const active = reportType === rt.value;
            return (
              <button
                key={rt.value}
                type="button"
                onClick={() => setReportType(rt.value)}
                className={`rounded-xl border p-3 text-left transition-all ${
                  active
                    ? 'border-[#163B65] bg-[#163B65] text-white shadow-xs'
                    : 'border-slate-200 bg-slate-50/50 text-slate-700 hover:border-slate-300 hover:bg-white'
                }`}
              >
                <p className="text-xs font-bold">{rt.label}</p>
                <p
                  className={`mt-1 text-[11px] leading-snug ${
                    active ? 'text-blue-100' : 'text-slate-500'
                  }`}
                >
                  {rt.description}
                </p>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-600">
              Tanggal Awal {isTransactionReport ? '' : '(Opsional)'}
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              disabled={!isTransactionReport}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#2563EB] disabled:bg-slate-100 disabled:text-slate-400"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-600">
              Tanggal Akhir {isTransactionReport ? '' : '(Opsional)'}
            </label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              disabled={!isTransactionReport}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#2563EB] disabled:bg-slate-100 disabled:text-slate-400"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-600">
              Nama / Kode Barang
            </label>
            <input
              type="text"
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              placeholder="Filter nama atau kode..."
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#2563EB]"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-600">
              Kondisi Barang
            </label>
            <select
              value={condition}
              onChange={(e) => setCondition(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-[#2563EB]"
            >
              <option value="ALL">Semua Kondisi</option>
              <option value="Baik">Baik</option>
              <option value="Rusak Ringan">Rusak Ringan</option>
              <option value="Rusak Berat">Rusak Berat</option>
            </select>
          </div>

          <div className="flex items-end">
            <button
              type="button"
              onClick={loadReport}
              disabled={loading}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4" />
              )}
              Terapkan Filter
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="no-print flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-[#DC2626]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Printable Report Sheet */}
      <div className="print-container rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
        <div className="mb-5 flex flex-col justify-between gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-[11px] font-bold tracking-wider text-[#2563EB] uppercase">
              DentalStock Official Report
            </p>
            <h3 className="mt-0.5 text-lg font-bold text-[#163B65]">
              {report?.title || 'Memuat Laporan...'}
            </h3>
            <p className="text-xs text-slate-500">{report?.subtitle}</p>
          </div>
          <div className="text-left text-xs text-slate-500 sm:text-right">
            <p>Tanggal Cetak:</p>
            <p className="font-semibold text-slate-700">
              {new Date().toLocaleDateString('id-ID', {
                day: '2-digit',
                month: 'long',
                year: 'numeric',
              })}
            </p>
          </div>
        </div>

        {loading ? (
          <div className="space-y-3 py-6">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-10 animate-pulse rounded-lg bg-slate-100" />
            ))}
          </div>
        ) : !report || report.rows.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-14 text-center">
            <FileBarChart2 className="h-10 w-10 text-slate-300" />
            <p className="mt-3 text-sm font-semibold text-slate-700">
              Tidak ada data untuk laporan ini
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Ubah filter laporan atau tambahkan data inventaris terlebih dahulu.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b-2 border-[#163B65] bg-slate-50 text-[11px] font-bold text-[#163B65] uppercase">
                  {report.columns.map((col) => (
                    <th key={col.key} className="px-3 py-3">
                      {col.header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {report.rows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/70">
                    {report.columns.map((col) => (
                      <td key={col.key} className="px-3 py-2.5 text-slate-700">
                        {String(row[col.key] ?? '-')}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Preview Modal before Print */}
      {showPreviewModal && report && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h3 className="text-base font-bold text-[#163B65]">
                  Preview Dokumen Laporan
                </h3>
                <p className="text-xs text-slate-500">{report.title}</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handlePrint}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#163B65] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F2947]"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Cetak Sekarang
                </button>
                <button
                  type="button"
                  onClick={() => setShowPreviewModal(false)}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Tutup
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto bg-slate-100 p-6">
              <div className="mx-auto max-w-4xl rounded-xl bg-white p-8 shadow-sm">
                <div className="border-b-2 border-[#163B65] pb-4">
                  <h4 className="text-lg font-bold text-[#163B65]">
                    DENTALSTOCK — SISTEM MANAJEMEN INVENTARIS KESEHATAN GIGI
                  </h4>
                  <p className="mt-1 text-sm font-semibold text-slate-800">
                    {report.title}
                  </p>
                  <p className="text-xs text-slate-500">{report.subtitle}</p>
                </div>

                <div className="mt-4 overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="bg-[#163B65] text-white">
                        {report.columns.map((col) => (
                          <th key={col.key} className="border border-slate-300 px-2.5 py-2">
                            {col.header}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {report.rows.map((row, idx) => (
                        <tr key={idx} className={idx % 2 === 1 ? 'bg-slate-50' : ''}>
                          {report.columns.map((col) => (
                            <td key={col.key} className="border border-slate-200 px-2.5 py-2">
                              {String(row[col.key] ?? '-')}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
