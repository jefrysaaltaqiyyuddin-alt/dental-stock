'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Archive,
  FileSpreadsheet,
  Plus,
  RefreshCw,
} from 'lucide-react';
import ConfirmDialog from '@/components/ConfirmDialog';
import ExcelImportModal from '@/components/ExcelImportModal';
import InventoryTable from '@/components/InventoryTable';
import ItemDetailModal from '@/components/ItemDetailModal';
import ItemModal from '@/components/ItemModal';
import {
  archiveInventoryItem,
  createInventoryItem,
  deleteInventoryItemPermanently,
  fetchInventoryItems,
  restoreInventoryItem,
  updateInventoryItem,
} from '@/services/inventory';
import { invalidateCache } from '@/lib/cache';
import type { ItemFormInput, ItemWithStock } from '@/types/database';

export default function InventarisPage() {
  const [items, setItems] = useState<ItemWithStock[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showArchived, setShowArchived] = useState(false);

  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ItemWithStock | null>(null);
  const [detailItem, setDetailItem] = useState<ItemWithStock | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<ItemWithStock | null>(null);
  const [archiving, setArchiving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ItemWithStock | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);

  const loadItems = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const all = await fetchInventoryItems(showArchived);
      setItems(
        showArchived ? all.filter((i) => !i.is_active) : all.filter((i) => i.is_active)
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat data inventaris.');
    } finally {
      setLoading(false);
    }
  }, [showArchived]);

  useEffect(() => {
    loadItems();
  }, [loadItems]);

  async function handleSaveItem(values: ItemFormInput) {
    if (editingItem) {
      await updateInventoryItem(editingItem.id, values);
    } else {
      await createInventoryItem(values);
    }
    await loadItems();
  }

  async function handleConfirmArchive() {
    if (!archiveTarget) return;
    setArchiving(true);
    try {
      await archiveInventoryItem(archiveTarget.id);
      setArchiveTarget(null);
      await loadItems();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengarsipkan barang.');
    } finally {
      setArchiving(false);
    }
  }

  async function handleConfirmDeletePermanent() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteInventoryItemPermanently(deleteTarget.id);
      setDeleteTarget(null);
      await loadItems();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus barang.');
    } finally {
      setDeleting(false);
    }
  }

  async function handleRestore(item: ItemWithStock) {
    try {
      await restoreInventoryItem(item.id);
      await loadItems();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memulihkan barang.');
    }
  }

  return (
    <div className="space-y-5">
      {/* Header Actions */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-[#163B65]">
            {showArchived ? 'Arsip Data Inventaris' : 'Data Inventaris Alat & Bahan'}
          </h2>
          <p className="text-xs text-slate-500">
            {showArchived
              ? 'Barang yang diarsipkan tidak muncul di daftar aktif, namun riwayat transaksinya tetap terjaga.'
              : 'Rumus otomatis: Sisa = Jumlah Awal + Total Masuk - Total Keluar.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowArchived((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
              showArchived
                ? 'border-[#163B65] bg-[#163B65] text-white'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Archive className="h-3.5 w-3.5" />
            {showArchived ? 'Lihat Barang Aktif' : 'Lihat Arsip'}
          </button>

          <button
            type="button"
            onClick={() => {
              invalidateCache();
              loadItems();
            }}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Segarkan
          </button>

          <button
            type="button"
            onClick={() => setImportModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-[#16A34A] transition-colors hover:bg-emerald-100"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            Import Excel
          </button>

          <button
            type="button"
            onClick={() => {
              setEditingItem(null);
              setItemModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#163B65] px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#0F2947]"
          >
            <Plus className="h-4 w-4" />
            Tambah Barang
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-[#DC2626]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <InventoryTable
        items={items}
        loading={loading}
        showArchived={showArchived}
        onViewDetail={(item) => setDetailItem(item)}
        onEdit={(item) => {
          setEditingItem(item);
          setItemModalOpen(true);
        }}
        onArchive={(item) => setArchiveTarget(item)}
        onDeletePermanent={(item) => setDeleteTarget(item)}
        onRestore={handleRestore}
      />

      <ItemModal
        open={itemModalOpen}
        editingItem={editingItem}
        onClose={() => {
          setItemModalOpen(false);
          setEditingItem(null);
        }}
        onSubmit={handleSaveItem}
      />

      <ItemDetailModal item={detailItem} onClose={() => setDetailItem(null)} />

      <ExcelImportModal
        open={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        onSuccess={loadItems}
      />

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        title="Arsipkan Data Barang?"
        description={
          archiveTarget
            ? `Barang "${archiveTarget.name}" (${archiveTarget.item_code}) akan diarsipkan (soft delete). Riwayat transaksi barang masuk dan keluar yang sudah tercatat tetap aman dan tidak dihapus.`
            : ''
        }
        confirmLabel="Ya, Arsipkan Barang"
        cancelLabel="Batal"
        variant="warning"
        loading={archiving}
        onConfirm={handleConfirmArchive}
        onCancel={() => setArchiveTarget(null)}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Hapus Barang Permanen?"
        description={
          deleteTarget
            ? `Barang "${deleteTarget.name}" (${deleteTarget.item_code}) beserta seluruh riwayat transaksinya akan dihapus permanen dari database dan tidak dapat dikembalikan.`
            : ''
        }
        confirmLabel="Ya, Hapus Permanen"
        cancelLabel="Batal"
        variant="danger"
        loading={deleting}
        onConfirm={handleConfirmDeletePermanent}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
