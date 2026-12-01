'use client';

import { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowDownToLine,
  ArrowUpFromLine,
  CheckCircle2,
  Loader2,
  Search,
} from 'lucide-react';
import { recordTransaction } from '@/services/transaction';
import type { ItemWithStock, TransactionType } from '@/types/database';
import { formatNumber, getTodayISO } from '@/utils/format';

interface TransactionFormProps {
  mode: TransactionType;
  items: ItemWithStock[];
  loadingItems: boolean;
  onSuccess: () => void;
}

export default function TransactionForm({
  mode,
  items,
  loadingItems,
  onSuccess,
}: TransactionFormProps) {
  const isIncoming = mode === 'IN';

  const [itemSearch, setItemSearch] = useState('');
  const [selectedItemId, setSelectedItemId] = useState('');
  const [transactionDate, setTransactionDate] = useState(getTodayISO());
  const [quantity, setQuantity] = useState<string>('1');
  const [fundingSource, setFundingSource] = useState('');
  const [purpose, setPurpose] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const filteredItems = useMemo(() => {
    const q = itemSearch.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (i) =>
        i.name.toLowerCase().includes(q) ||
        i.item_code.toLowerCase().includes(q)
    );
  }, [items, itemSearch]);

  const selectedItem = useMemo(
    () => items.find((i) => i.id === selectedItemId) || null,
    [items, selectedItemId]
  );

  function handleSelectItem(id: string) {
    setSelectedItemId(id);
    setError(null);
    setSuccessMessage(null);
    const found = items.find((i) => i.id === id);
    if (found && isIncoming && !fundingSource) {
      setFundingSource(found.funding_source || '');
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);

    if (!selectedItem) {
      setError('Pilih barang terlebih dahulu.');
      return;
    }

    const qty = Number.parseInt(quantity, 10);
    if (Number.isNaN(qty) || qty <= 0) {
      setError('Jumlah barang harus lebih dari 0.');
      return;
    }

    if (!isIncoming && qty > selectedItem.current_stock) {
      setError(
        `Jumlah keluar (${qty}) tidak boleh melebihi stok tersedia (${selectedItem.current_stock} ${selectedItem.unit}).`
      );
      return;
    }

    if (!transactionDate) {
      setError('Tanggal transaksi wajib diisi.');
      return;
    }

    if (!isIncoming && !purpose.trim()) {
      setError('Tujuan penggunaan wajib diisi untuk pencatatan barang keluar.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await recordTransaction({
        item_id: selectedItem.id,
        type: mode,
        quantity: qty,
        transaction_date: transactionDate,
        funding_source: isIncoming ? fundingSource.trim() : '',
        purpose: isIncoming ? '' : purpose.trim(),
        notes: notes.trim(),
      });

      setSuccessMessage(
        `${isIncoming ? 'Barang masuk' : 'Barang keluar'} berhasil dicatat untuk ${
          selectedItem.name
        } (${selectedItem.item_code}). Sisa stok terbaru: ${formatNumber(
          result.current_stock
        )} ${selectedItem.unit}.`
      );

      setQuantity('1');
      setPurpose('');
      setNotes('');
      onSuccess();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal menyimpan transaksi ke database.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
      <div className="mb-5 flex items-center gap-3">
        <div
          className={`flex h-11 w-11 items-center justify-center rounded-xl ${
            isIncoming
              ? 'bg-emerald-50 text-[#16A34A]'
              : 'bg-red-50 text-[#DC2626]'
          }`}
        >
          {isIncoming ? (
            <ArrowDownToLine className="h-5 w-5" />
          ) : (
            <ArrowUpFromLine className="h-5 w-5" />
          )}
        </div>
        <div>
          <h2 className="text-base font-bold text-[#163B65]">
            {isIncoming ? 'Formulir Barang Masuk' : 'Formulir Barang Keluar'}
          </h2>
          <p className="text-xs text-slate-500">
            {isIncoming
              ? 'Stok akan bertambah otomatis melalui transaksi database atomik.'
              : 'Stok akan berkurang otomatis dan divalidasi agar tidak melebihi stok tersedia.'}
          </p>
        </div>
      </div>

      {error && (
        <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-[#DC2626]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {successMessage && (
        <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-[#16A34A]">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Search & Select Item */}
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
            Cari &amp; Pilih Barang <span className="text-[#DC2626]">*</span>
          </label>
          <div className="relative mb-2">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={itemSearch}
              onChange={(e) => setItemSearch(e.target.value)}
              placeholder="Filter daftar barang berdasarkan nama atau kode..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2 pr-4 pl-10 text-sm outline-none focus:border-[#2563EB] focus:bg-white"
            />
          </div>

          <select
            value={selectedItemId}
            onChange={(e) => handleSelectItem(e.target.value)}
            disabled={loadingItems}
            required
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15"
          >
            <option value="">
              {loadingItems ? 'Memuat daftar barang...' : '-- Pilih Alat / Bahan --'}
            </option>
            {filteredItems.map((item) => (
              <option key={item.id} value={item.id}>
                [{item.item_code}] {item.name} — Sisa: {item.current_stock} {item.unit}
              </option>
            ))}
          </select>
        </div>

        {/* Auto-filled Item Details */}
        <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 sm:grid-cols-3">
          <div>
            <p className="text-[11px] font-medium text-slate-500">Kode Barang</p>
            <p className="mt-0.5 font-mono text-sm font-bold text-[#163B65]">
              {selectedItem?.item_code || '-'}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium text-slate-500">Nama Barang</p>
            <p className="mt-0.5 truncate text-sm font-semibold text-slate-800">
              {selectedItem?.name || '-'}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium text-slate-500">Stok Tersedia</p>
            <p className="mt-0.5 text-sm font-bold text-slate-900">
              {selectedItem
                ? `${formatNumber(selectedItem.current_stock)} ${selectedItem.unit}`
                : '-'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              {isIncoming ? 'Tanggal Barang Masuk' : 'Tanggal Barang Keluar'}{' '}
              <span className="text-[#DC2626]">*</span>
            </label>
            <input
              type="date"
              value={transactionDate}
              onChange={(e) => setTransactionDate(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15"
              required
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              {isIncoming ? 'Jumlah Barang Masuk' : 'Jumlah Barang Keluar'}{' '}
              {selectedItem ? `(${selectedItem.unit})` : ''}{' '}
              <span className="text-[#DC2626]">*</span>
            </label>
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={!isIncoming && selectedItem ? selectedItem.current_stock : undefined}
              step={1}
              value={quantity}
              onChange={(e) => {
                const val = e.target.value;
                if (val === '' || /^\d+$/.test(val)) {
                  setQuantity(val);
                }
              }}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15"
              required
            />
          </div>

          {isIncoming ? (
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Sumber Dana
              </label>
              <input
                type="text"
                value={fundingSource}
                onChange={(e) => setFundingSource(e.target.value)}
                placeholder="Contoh: APBD, BLUD, DAK, Hibah"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15"
              />
            </div>
          ) : (
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Tujuan Penggunaan <span className="text-[#DC2626]">*</span>
              </label>
              <input
                type="text"
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                placeholder="Contoh: Poli Gigi Umum, Tindakan Konservasi, Sterilisasi"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15"
                required
              />
            </div>
          )}

          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Keterangan
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Catatan tambahan nomor faktur, batch, atau penanggung jawab..."
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting || !selectedItem}
          className={`inline-flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold text-white shadow-xs transition-all disabled:opacity-50 ${
            isIncoming
              ? 'bg-[#16A34A] hover:bg-emerald-700'
              : 'bg-[#DC2626] hover:bg-red-700'
          }`}
        >
          {submitting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : isIncoming ? (
            <ArrowDownToLine className="h-4 w-4" />
          ) : (
            <ArrowUpFromLine className="h-4 w-4" />
          )}
          {submitting
            ? 'Menyimpan Transaksi...'
            : isIncoming
              ? 'Simpan Barang Masuk'
              : 'Simpan Barang Keluar'}
        </button>
      </form>
    </div>
  );
}
