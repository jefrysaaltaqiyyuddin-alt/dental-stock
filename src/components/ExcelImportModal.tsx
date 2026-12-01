'use client';

import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import {
  fetchExistingItemCodes,
  importExcelRows,
  type ImportBatchResult,
} from '@/services/inventory';
import type { ExcelImportRowPreview } from '@/types/database';
import { downloadExcelTemplate, parseInventoryExcelFile } from '@/utils/excel';
import { formatNumber, getTodayISO } from '@/utils/format';

interface ExcelImportModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export default function ExcelImportModal({
  open,
  onClose,
  onSuccess,
}: ExcelImportModalProps) {
  const [fileName, setFileName] = useState('');
  const [sheetName, setSheetName] = useState('');
  const [migrationDate, setMigrationDate] = useState(getTodayISO());
  const [rows, setRows] = useState<ExcelImportRowPreview[]>([]);
  const [parsing, setParsing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ImportBatchResult | null>(null);

  if (!open) return null;

  const validCount = rows.filter((r) => r.isValid).length;
  const invalidCount = rows.length - validCount;

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setError(null);
    setResult(null);
    setParsing(true);
    setFileName(file.name);

    try {
      const existingCodes = await fetchExistingItemCodes();
      const parsed = await parseInventoryExcelFile(file, existingCodes);
      setSheetName(parsed.sheetName);
      setRows(parsed.rows);
    } catch (err) {
      setRows([]);
      setError(err instanceof Error ? err.message : 'Gagal membaca file Excel.');
    } finally {
      setParsing(false);
    }
  }

  async function handleImport() {
    if (!rows.length) return;
    setImporting(true);
    setError(null);
    try {
      const res = await importExcelRows(rows, migrationDate);
      setResult(res);
      if (res.successCount > 0) {
        onSuccess();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengimpor data ke Supabase.');
    } finally {
      setImporting(false);
    }
  }

  function handleResetAndClose() {
    setFileName('');
    setSheetName('');
    setRows([]);
    setResult(null);
    setError(null);
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
    >
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-[#16A34A]">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#163B65]">
                Import Data Inventaris dari Excel
              </h2>
              <p className="text-xs text-slate-500">
                Mendukung migrasi file Excel lama (mis. inventaris_20261130_2159.xlsx) tanpa menggandakan stok.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleResetAndClose}
            disabled={importing}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-6">
          <div className="rounded-xl border border-blue-100 bg-blue-50/70 p-4 text-xs leading-relaxed text-slate-700">
            <p className="font-semibold text-[#163B65]">
              Mekanisme Migrasi Stok Akurat:
            </p>
            <p className="mt-1">
              Kolom <strong>Jumlah Awal</strong> disimpan sebagai stok awal master barang. Kolom{' '}
              <strong>Masuk</strong> &amp; <strong>Keluar</strong> dicatat sebagai transaksi migrasi awal
              sehingga <strong>Sisa = Jumlah Awal + Masuk - Keluar</strong> konsisten dengan Excel dan nilai{' '}
              <strong>Sisa</strong> tidak dihitung ganda sebagai transaksi baru.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex-1">
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Unggah File Excel (.xlsx / .xls)
              </label>
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/60 px-4 py-4 text-sm font-medium text-slate-700 transition-colors hover:border-[#2563EB] hover:bg-blue-50/40">
                {parsing ? (
                  <Loader2 className="h-5 w-5 animate-spin text-[#2563EB]" />
                ) : (
                  <Upload className="h-5 w-5 text-[#2563EB]" />
                )}
                <span>
                  {fileName
                    ? `File dipilih: ${fileName} (Sheet: ${sheetName || '-'})`
                    : 'Klik untuk memilih file Excel inventaris...'}
                </span>
                <input
                  type="file"
                  accept=".xlsx,.xls"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            </div>

            <div className="w-full sm:w-48">
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Tanggal Pencatatan Migrasi
              </label>
              <input
                type="date"
                value={migrationDate}
                onChange={(e) => setMigrationDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#2563EB]"
              />
            </div>

            <button
              type="button"
              onClick={downloadExcelTemplate}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-4 w-4" />
              Unduh Template
            </button>
          </div>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-[#DC2626]">
              {error}
            </div>
          )}

          {result && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex flex-wrap items-center gap-4 text-sm font-semibold">
                <span className="inline-flex items-center gap-1.5 text-[#16A34A]">
                  <CheckCircle2 className="h-4 w-4" />
                  Berhasil diimpor: {result.successCount} data
                </span>
                <span className="inline-flex items-center gap-1.5 text-[#DC2626]">
                  <XCircle className="h-4 w-4" />
                  Gagal / Dilewati: {result.failedCount} data
                </span>
              </div>
              {result.failures.length > 0 && (
                <ul className="mt-2 max-h-32 space-y-1 overflow-y-auto text-xs text-red-700">
                  {result.failures.map((f, idx) => (
                    <li key={idx}>
                      Baris {f.rowNumber} ({f.item_code}): {f.reason}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* Preview Table */}
          {rows.length > 0 && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-slate-700">
                  Preview Data ({rows.length} baris terbaca)
                </span>
                <div className="flex items-center gap-3">
                  <span className="font-semibold text-[#16A34A]">
                    Valid: {validCount}
                  </span>
                  <span className="font-semibold text-[#DC2626]">
                    Error: {invalidCount}
                  </span>
                </div>
              </div>

              <div className="max-h-80 overflow-auto rounded-xl border border-slate-200">
                <table className="w-full min-w-[960px] border-collapse text-left text-xs">
                  <thead className="sticky top-0 bg-slate-50 text-[11px] font-semibold text-slate-600 uppercase">
                    <tr className="border-b border-slate-200">
                      <th className="px-3 py-2.5">Baris</th>
                      <th className="px-3 py-2.5">Status</th>
                      <th className="px-3 py-2.5">Kode Barang</th>
                      <th className="px-3 py-2.5">Nama Alat/Bahan</th>
                      <th className="px-3 py-2.5">Satuan</th>
                      <th className="px-3 py-2.5 text-right">Awal</th>
                      <th className="px-3 py-2.5 text-right">Masuk</th>
                      <th className="px-3 py-2.5 text-right">Keluar</th>
                      <th className="px-3 py-2.5 text-right">Sisa Hitung</th>
                      <th className="px-3 py-2.5">Kondisi</th>
                      <th className="px-3 py-2.5">Sumber Dana</th>
                      <th className="px-3 py-2.5">Validasi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {rows.map((row) => (
                      <tr
                        key={`${row.rowNumber}-${row.item_code}`}
                        className={row.isValid ? 'bg-white' : 'bg-red-50/50'}
                      >
                        <td className="px-3 py-2 text-slate-500">#{row.rowNumber}</td>
                        <td className="px-3 py-2">
                          {row.isValid ? (
                            row.warnings.length > 0 ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                                <AlertTriangle className="h-3 w-3" /> Peringatan
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-[#16A34A]">
                                <CheckCircle2 className="h-3 w-3" /> Siap
                              </span>
                            )
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-semibold text-[#DC2626]">
                              <XCircle className="h-3 w-3" /> Error
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2 font-mono font-semibold text-[#163B65]">
                          {row.item_code || '-'}
                        </td>
                        <td className="px-3 py-2 font-medium text-slate-900">
                          {row.name || '-'}
                        </td>
                        <td className="px-3 py-2">{row.unit || '-'}</td>
                        <td className="px-3 py-2 text-right">
                          {formatNumber(row.initial_stock)}
                        </td>
                        <td className="px-3 py-2 text-right text-[#16A34A]">
                          +{formatNumber(row.masuk)}
                        </td>
                        <td className="px-3 py-2 text-right text-[#DC2626]">
                          -{formatNumber(row.keluar)}
                        </td>
                        <td className="px-3 py-2 text-right font-bold">
                          {formatNumber(row.computed_sisa)}
                        </td>
                        <td className="px-3 py-2">{row.condition}</td>
                        <td className="px-3 py-2">{row.funding_source}</td>
                        <td className="max-w-[240px] px-3 py-2">
                          {row.errors.length > 0 ? (
                            <span className="text-red-700">{row.errors.join('; ')}</span>
                          ) : row.warnings.length > 0 ? (
                            <span className="text-amber-700">
                              {row.warnings.join('; ')}
                            </span>
                          ) : (
                            <span className="text-slate-400">OK</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-col-reverse gap-2 border-t border-slate-100 bg-slate-50/70 px-6 py-4 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={handleResetAndClose}
            disabled={importing}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Tutup
          </button>
          <button
            type="button"
            onClick={handleImport}
            disabled={importing || validCount === 0}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#163B65] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#0F2947] disabled:opacity-50"
          >
            {importing && <Loader2 className="h-4 w-4 animate-spin" />}
            Impor {validCount} Data Valid ke Supabase
          </button>
        </div>
      </div>
    </div>
  );
}
