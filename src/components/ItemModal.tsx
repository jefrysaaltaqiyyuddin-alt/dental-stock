'use client';

import { useEffect, useState } from 'react';
import { Loader2, Save, X } from 'lucide-react';
import type { ItemFormInput, ItemWithStock } from '@/types/database';

interface ItemModalProps {
  open: boolean;
  editingItem: ItemWithStock | null;
  onClose: () => void;
  onSubmit: (values: ItemFormInput) => Promise<void>;
}

const UNIT_OPTIONS = [
  'Box',
  'Pcs',
  'Set',
  'Tube',
  'Botol',
  'Pack',
  'Syringe',
  'Unit',
  'Ampul',
  'Sachet',
  'Roll',
  'Lembar',
];

const DEFAULT_VALUES: ItemFormInput = {
  item_code: '',
  name: '',
  unit: 'Box',
  initial_stock: 0,
  minimum_stock: 5,
  condition: 'Baik',
  funding_source: 'APBD',
  description: '',
};

export default function ItemModal({
  open,
  editingItem,
  onClose,
  onSubmit,
}: ItemModalProps) {
  const [form, setForm] = useState<ItemFormInput>(DEFAULT_VALUES);
  const [customUnitMode, setCustomUnitMode] = useState(false);
  const [initialStockText, setInitialStockText] = useState('0');
  const [minimumStockText, setMinimumStockText] = useState('5');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      if (editingItem) {
        setForm({
          item_code: editingItem.item_code,
          name: editingItem.name,
          unit: editingItem.unit,
          initial_stock: editingItem.initial_stock,
          minimum_stock: editingItem.minimum_stock,
          condition: editingItem.condition,
          funding_source: editingItem.funding_source,
          description: editingItem.description || '',
        });
        setInitialStockText(String(editingItem.initial_stock));
        setMinimumStockText(String(editingItem.minimum_stock));
        setCustomUnitMode(
          Boolean(editingItem.unit && !UNIT_OPTIONS.includes(editingItem.unit))
        );
      } else {
        setForm(DEFAULT_VALUES);
        setInitialStockText('');
        setMinimumStockText('5');
        setCustomUnitMode(false);
      }
      setError(null);
    }
  }, [open, editingItem]);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!form.name.trim()) {
      setError('Nama Alat/Bahan wajib diisi.');
      return;
    }
    if (!form.item_code.trim()) {
      setError('Kode Barang wajib diisi dan harus unik.');
      return;
    }
    if (!form.unit.trim()) {
      setError('Satuan barang wajib diisi.');
      return;
    }

    const parsedInitial =
      initialStockText.trim() === '' ? 0 : Number.parseInt(initialStockText, 10);
    const parsedMinimum =
      minimumStockText.trim() === '' ? 0 : Number.parseInt(minimumStockText, 10);

    if (Number.isNaN(parsedInitial) || parsedInitial < 0) {
      setError('Jumlah Awal harus bilangan bulat minimal 0.');
      return;
    }
    if (Number.isNaN(parsedMinimum) || parsedMinimum < 0) {
      setError('Batas Minimum Stok harus bilangan bulat minimal 0.');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({
        ...form,
        initial_stock: parsedInitial,
        minimum_stock: parsedMinimum,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan data barang.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
    >
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div>
            <h2 className="text-lg font-bold text-[#163B65]">
              {editingItem ? 'Edit Data Barang' : 'Tambah Barang Inventaris'}
            </h2>
            <p className="text-xs text-slate-500">
              Lengkapi informasi alat atau bahan kesehatan gigi di bawah ini.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-[#DC2626]">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Nama Alat / Bahan <span className="text-[#DC2626]">*</span>
              </label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                placeholder="Contoh: Komposit Resin A2, Kaca Mulut No. 4"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15"
                required
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Kode Barang (Unik) <span className="text-[#DC2626]">*</span>
              </label>
              <input
                type="text"
                value={form.item_code}
                onChange={(e) =>
                  setForm((p) => ({ ...p, item_code: e.target.value.toUpperCase() }))
                }
                placeholder="Contoh: ALT-001 atau BHP-012"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 font-mono text-sm uppercase outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15"
                required
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Satuan <span className="text-[#DC2626]">*</span>
              </label>
              <select
                value={customUnitMode ? '__OTHER__' : form.unit}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === '__OTHER__') {
                    setCustomUnitMode(true);
                    setForm((p) => ({ ...p, unit: '' }));
                  } else {
                    setCustomUnitMode(false);
                    setForm((p) => ({ ...p, unit: val }));
                  }
                }}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15"
              >
                {UNIT_OPTIONS.map((unitOpt) => (
                  <option key={unitOpt} value={unitOpt}>
                    {unitOpt}
                  </option>
                ))}
                <option value="__OTHER__">Lainnya (Ketik Sendiri)</option>
              </select>
              {customUnitMode && (
                <input
                  type="text"
                  value={form.unit}
                  onChange={(e) => setForm((p) => ({ ...p, unit: e.target.value }))}
                  placeholder="Ketik satuan khusus, mis. Strip, Vial..."
                  className="mt-2 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15"
                  required
                />
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Jumlah Awal <span className="text-[#DC2626]">*</span>
              </label>
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                placeholder="0"
                value={initialStockText}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === '' || /^\d+$/.test(val)) {
                    setInitialStockText(val);
                  }
                }}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15"
              />
              {editingItem && (
                <p className="mt-1 text-[11px] text-slate-500">
                  Sisa stok akan otomatis dihitung ulang: Awal + Masuk (
                  {editingItem.total_in}) - Keluar ({editingItem.total_out}).
                </p>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Batas Minimum Stok (Notifikasi)
              </label>
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                placeholder="5"
                value={minimumStockText}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === '' || /^\d+$/.test(val)) {
                    setMinimumStockText(val);
                  }
                }}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Kondisi Barang
              </label>
              <select
                value={form.condition}
                onChange={(e) => setForm((p) => ({ ...p, condition: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#2563EB]"
              >
                <option value="Baik">Baik</option>
                <option value="Rusak Ringan">Rusak Ringan</option>
                <option value="Rusak Berat">Rusak Berat</option>
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Sumber Dana
              </label>
              <input
                type="text"
                value={form.funding_source}
                onChange={(e) =>
                  setForm((p) => ({ ...p, funding_source: e.target.value }))
                }
                placeholder="Contoh: APBD, BLUD, DAK, Swadana"
                list="funding-suggestions"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15"
              />
              <datalist id="funding-suggestions">
                <option value="APBD" />
                <option value="BLUD" />
                <option value="DAK" />
                <option value="APBN" />
                <option value="Swadana" />
                <option value="Hibah" />
              </datalist>
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Keterangan
              </label>
              <textarea
                rows={3}
                value={form.description}
                onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                placeholder="Catatan lokasi penyimpanan, spesifikasi, tanggal kedaluwarsa, dll."
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15"
              />
            </div>
          </div>

          <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#163B65] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#0F2947] disabled:opacity-60"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              {editingItem ? 'Simpan Perubahan' : 'Simpan Barang'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
