import { fetchInventoryItems } from '@/services/inventory';
import { fetchTransactions } from '@/services/transaction';
import type { ItemWithStock, TransactionWithItem } from '@/types/database';
import { formatDate, getStockStatusLabel, isDamagedCondition } from '@/utils/format';
import type { ExportColumn } from '@/utils/export';

export type ReportType =
  | 'all_inventory'
  | 'incoming'
  | 'outgoing'
  | 'current_stock'
  | 'condition';

export interface ReportFilter {
  type: ReportType;
  startDate?: string;
  endDate?: string;
  itemName?: string;
  transactionType?: 'ALL' | 'IN' | 'OUT';
  condition?: string;
}

export interface GeneratedReport {
  title: string;
  subtitle: string;
  columns: ExportColumn[];
  rows: Record<string, string | number>[];
}

export async function generateReportData(filter: ReportFilter): Promise<GeneratedReport> {
  const searchName = (filter.itemName || '').trim().toLowerCase();

  if (filter.type === 'incoming' || filter.type === 'outgoing') {
    const txType = filter.type === 'incoming' ? 'IN' : 'OUT';
    const transactions = await fetchTransactions({
      type: txType,
      startDate: filter.startDate || undefined,
      endDate: filter.endDate || undefined,
    });

    const filtered = transactions.filter((tx: TransactionWithItem) => {
      const name = (tx.item?.name || '').toLowerCase();
      const code = (tx.item?.item_code || '').toLowerCase();
      const matchesName = !searchName || name.includes(searchName) || code.includes(searchName);
      const matchesCondition =
        !filter.condition ||
        filter.condition === 'ALL' ||
        (tx.item?.condition || '').toLowerCase() === filter.condition.toLowerCase();
      return matchesName && matchesCondition;
    });

    const isIncoming = filter.type === 'incoming';
    const columns: ExportColumn[] = [
      { header: 'No', key: 'no', width: 6 },
      { header: 'Tanggal', key: 'tanggal', width: 15 },
      { header: 'Kode Barang', key: 'kode', width: 15 },
      { header: 'Nama Alat/Bahan', key: 'nama', width: 30 },
      { header: 'Satuan', key: 'satuan', width: 12 },
      { header: 'Jumlah', key: 'jumlah', width: 12 },
      { header: isIncoming ? 'Sumber Dana' : 'Tujuan Penggunaan', key: 'detail', width: 24 },
      { header: 'Keterangan', key: 'keterangan', width: 28 },
    ];

    const rows = filtered.map((tx, idx) => ({
      no: idx + 1,
      tanggal: formatDate(tx.transaction_date),
      kode: tx.item?.item_code || '-',
      nama: tx.item?.name || '-',
      satuan: tx.item?.unit || '-',
      jumlah: tx.quantity,
      detail: isIncoming ? tx.funding_source || tx.item?.funding_source || '-' : tx.purpose || '-',
      keterangan: tx.notes || '-',
    }));

    return {
      title: isIncoming ? 'Laporan Barang Masuk' : 'Laporan Barang Keluar',
      subtitle: `Periode: ${filter.startDate || 'Awal'} s.d. ${filter.endDate || 'Sekarang'} | Total Baris: ${rows.length}`,
      columns,
      rows,
    };
  }

  // Inventory-based reports (all_inventory, current_stock, condition)
  const items = await fetchInventoryItems(false);
  let filteredItems: ItemWithStock[] = items.filter((item) => {
    const matchesName =
      !searchName ||
      item.name.toLowerCase().includes(searchName) ||
      item.item_code.toLowerCase().includes(searchName);
    const matchesCondition =
      !filter.condition ||
      filter.condition === 'ALL' ||
      item.condition.toLowerCase() === filter.condition.toLowerCase();
    return matchesName && matchesCondition;
  });

  if (filter.type === 'condition' && (!filter.condition || filter.condition === 'ALL')) {
    // Sort damaged items first so condition report highlights issues cleanly
    filteredItems = [...filteredItems].sort((a, b) => {
      const aDmg = isDamagedCondition(a.condition) ? 0 : 1;
      const bDmg = isDamagedCondition(b.condition) ? 0 : 1;
      return aDmg - bDmg;
    });
  }

  if (filter.type === 'current_stock') {
    const columns: ExportColumn[] = [
      { header: 'No', key: 'no', width: 6 },
      { header: 'Kode Barang', key: 'kode', width: 15 },
      { header: 'Nama Alat/Bahan', key: 'nama', width: 32 },
      { header: 'Satuan', key: 'satuan', width: 12 },
      { header: 'Stok Saat Ini', key: 'sisa', width: 14 },
      { header: 'Batas Minimum', key: 'minimum', width: 14 },
      { header: 'Status Stok', key: 'status', width: 16 },
      { header: 'Kondisi', key: 'kondisi', width: 16 },
    ];

    const rows = filteredItems.map((item, idx) => ({
      no: idx + 1,
      kode: item.item_code,
      nama: item.name,
      satuan: item.unit,
      sisa: item.current_stock,
      minimum: item.minimum_stock,
      status: getStockStatusLabel(item.stock_status),
      kondisi: item.condition,
    }));

    return {
      title: 'Laporan Stok Saat Ini',
      subtitle: `Total Jenis Barang: ${rows.length}`,
      columns,
      rows,
    };
  }

  if (filter.type === 'condition') {
    const columns: ExportColumn[] = [
      { header: 'No', key: 'no', width: 6 },
      { header: 'Kode Barang', key: 'kode', width: 15 },
      { header: 'Nama Alat/Bahan', key: 'nama', width: 32 },
      { header: 'Satuan', key: 'satuan', width: 12 },
      { header: 'Sisa Stok', key: 'sisa', width: 12 },
      { header: 'Kondisi', key: 'kondisi', width: 18 },
      { header: 'Sumber Dana', key: 'sumber_dana', width: 20 },
      { header: 'Keterangan', key: 'keterangan', width: 28 },
    ];

    const rows = filteredItems.map((item, idx) => ({
      no: idx + 1,
      kode: item.item_code,
      nama: item.name,
      satuan: item.unit,
      sisa: item.current_stock,
      kondisi: item.condition,
      sumber_dana: item.funding_source,
      keterangan: item.description || '-',
    }));

    return {
      title: 'Laporan Kondisi Barang Inventaris',
      subtitle: `Filter Kondisi: ${filter.condition && filter.condition !== 'ALL' ? filter.condition : 'Semua Kondisi'} | Total: ${rows.length}`,
      columns,
      rows,
    };
  }

  // Default: all_inventory (matches exact Excel columns requested)
  const columns: ExportColumn[] = [
    { header: 'No', key: 'no', width: 6 },
    { header: 'Nama Alat/Bahan', key: 'nama', width: 30 },
    { header: 'Kode Barang', key: 'kode', width: 15 },
    { header: 'Satuan', key: 'satuan', width: 11 },
    { header: 'Jumlah Awal', key: 'awal', width: 12 },
    { header: 'Masuk', key: 'masuk', width: 10 },
    { header: 'Keluar', key: 'keluar', width: 10 },
    { header: 'Sisa', key: 'sisa', width: 10 },
    { header: 'Kondisi', key: 'kondisi', width: 15 },
    { header: 'Sumber Dana', key: 'sumber_dana', width: 18 },
    { header: 'Keterangan', key: 'keterangan', width: 26 },
  ];

  const rows = filteredItems.map((item, idx) => ({
    no: idx + 1,
    nama: item.name,
    kode: item.item_code,
    satuan: item.unit,
    awal: item.initial_stock,
    masuk: item.total_in,
    keluar: item.total_out,
    sisa: item.current_stock,
    kondisi: item.condition,
    sumber_dana: item.funding_source,
    keterangan: item.description || '-',
  }));

  return {
    title: 'Laporan Semua Inventaris Alat & Bahan Kesehatan Gigi',
    subtitle: `Total Item Aktif: ${rows.length}`,
    columns,
    rows,
  };
}
