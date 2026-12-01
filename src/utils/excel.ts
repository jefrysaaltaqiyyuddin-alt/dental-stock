import * as XLSX from 'xlsx';
import type { ExcelImportRowPreview } from '@/types/database';

function normalizeHeader(header: string): string {
  return String(header || '')
    .trim()
    .toLowerCase()
    .replace(/[_\s/.-]+/g, ' ');
}

function parseNonNegativeInt(raw: unknown): { value: number; valid: boolean } {
  if (raw === undefined || raw === null || String(raw).trim() === '') {
    return { value: 0, valid: true };
  }
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw) || raw < 0 || !Number.isInteger(raw)) {
      return { value: 0, valid: false };
    }
    return { value: raw, valid: true };
  }
  const cleaned = String(raw).trim().replace(/\./g, '').replace(/,/g, '');
  if (!/^\d+$/.test(cleaned)) {
    return { value: 0, valid: false };
  }
  const num = Number.parseInt(cleaned, 10);
  if (Number.isNaN(num) || num < 0) {
    return { value: 0, valid: false };
  }
  return { value: num, valid: true };
}

function findColumnValue(row: Record<string, unknown>, candidates: string[]): unknown {
  const keys = Object.keys(row);
  for (const candidate of candidates) {
    const target = normalizeHeader(candidate);
    const matchedKey = keys.find((k) => normalizeHeader(k) === target);
    if (matchedKey !== undefined) {
      return row[matchedKey];
    }
  }
  return undefined;
}

export async function parseInventoryExcelFile(
  file: File,
  existingCodes: Set<string>
): Promise<{ rows: ExcelImportRowPreview[]; sheetName: string }> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });

  if (!workbook.SheetNames.length) {
    throw new Error('File Excel tidak memiliki sheet yang dapat dibaca.');
  }

  const sheetName = workbook.SheetNames[0];
  const worksheet = workbook.Sheets[sheetName];
  const rawJson = XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet, {
    defval: '',
    raw: true,
  });

  if (!rawJson.length) {
    throw new Error('Sheet Excel kosong atau tidak memiliki baris data.');
  }

  const seenCodesInFile = new Set<string>();
  const rows: ExcelImportRowPreview[] = [];

  rawJson.forEach((rawRow, idx) => {
    const rowNumber = idx + 2; // Header at row 1
    const errors: string[] = [];
    const warnings: string[] = [];

    const noVal = findColumnValue(rawRow, ['no', 'nomor']);
    const nameVal = findColumnValue(rawRow, ['nama alat/bahan', 'nama alat bahan', 'nama barang', 'nama']);
    const codeVal = findColumnValue(rawRow, ['kode barang', 'kode', 'item code', 'item_code']);
    const unitVal = findColumnValue(rawRow, ['satuan', 'unit']);
    const initialVal = findColumnValue(rawRow, ['jumlah awal', 'stok awal', 'initial stock', 'initial_stock']);
    const inVal = findColumnValue(rawRow, ['masuk', 'barang masuk', 'total masuk']);
    const outVal = findColumnValue(rawRow, ['keluar', 'barang keluar', 'total keluar']);
    const sisaVal = findColumnValue(rawRow, ['sisa', 'sisa stok', 'stok saat ini', 'stok']);
    const conditionVal = findColumnValue(rawRow, ['kondisi', 'condition']);
    const fundingVal = findColumnValue(rawRow, ['sumber dana', 'funding source', 'funding_source']);
    const descVal = findColumnValue(rawRow, ['keterangan', 'catatan', 'description', 'notes']);

    const name = String(nameVal ?? '').trim();
    const item_code = String(codeVal ?? '').trim().toUpperCase();
    const unit = String(unitVal ?? '').trim();
    const condition = String(conditionVal ?? '').trim() || 'Baik';
    const funding_source = String(fundingVal ?? '').trim() || '-';
    const description = String(descVal ?? '').trim();

    // Skip completely blank trailing rows
    if (!name && !item_code && !unit && String(noVal ?? '').trim() === '') {
      return;
    }

    if (!name) errors.push('Nama Alat/Bahan wajib diisi');
    if (!item_code) errors.push('Kode Barang wajib diisi');
    if (!unit) errors.push('Satuan wajib diisi');

    if (item_code) {
      if (existingCodes.has(item_code)) {
        errors.push(`Kode Barang "${item_code}" sudah terdaftar di database`);
      }
      if (seenCodesInFile.has(item_code)) {
        errors.push(`Kode Barang "${item_code}" duplikat di dalam file Excel`);
      }
      seenCodesInFile.add(item_code);
    }

    const parsedInitial = parseNonNegativeInt(initialVal);
    const parsedIn = parseNonNegativeInt(inVal);
    const parsedOut = parseNonNegativeInt(outVal);
    const hasExplicitSisa = sisaVal !== undefined && sisaVal !== null && String(sisaVal).trim() !== '';
    const parsedSisa = parseNonNegativeInt(sisaVal);

    if (!parsedInitial.valid) errors.push('Jumlah Awal harus berupa bilangan bulat >= 0');
    if (!parsedIn.valid) errors.push('Masuk harus berupa bilangan bulat >= 0');
    if (!parsedOut.valid) errors.push('Keluar harus berupa bilangan bulat >= 0');
    if (hasExplicitSisa && !parsedSisa.valid) errors.push('Sisa harus berupa bilangan bulat >= 0');

    const computed_sisa = parsedInitial.value + parsedIn.value - parsedOut.value;
    if (computed_sisa < 0) {
      errors.push(
        `Perhitungan (Jumlah Awal ${parsedInitial.value} + Masuk ${parsedIn.value} - Keluar ${parsedOut.value}) menghasilkan stok negatif (${computed_sisa})`
      );
    }

    if (hasExplicitSisa && parsedSisa.valid && parsedSisa.value !== computed_sisa) {
      warnings.push(
        `Nilai Sisa di Excel (${parsedSisa.value}) berbeda dengan rumus (${computed_sisa}). Sistem akan memakai rumus Jumlah Awal + Masuk - Keluar.`
      );
    }

    rows.push({
      rowNumber,
      no: noVal !== undefined && String(noVal).trim() !== '' ? String(noVal).trim() : idx + 1,
      name,
      item_code,
      unit,
      initial_stock: parsedInitial.value,
      masuk: parsedIn.value,
      keluar: parsedOut.value,
      sisa: hasExplicitSisa ? parsedSisa.value : computed_sisa,
      computed_sisa,
      condition,
      funding_source,
      description,
      errors,
      warnings,
      isValid: errors.length === 0,
    });
  });

  return { rows, sheetName };
}

export function downloadExcelTemplate(): void {
  const headers = [
    [
      'No',
      'Nama Alat/Bahan',
      'Kode Barang',
      'Satuan',
      'Jumlah Awal',
      'Masuk',
      'Keluar',
      'Sisa',
      'Kondisi',
      'Sumber Dana',
      'Keterangan',
    ],
    [
      1,
      'Contoh: Sarung Tangan Nitril (Size M)',
      'BHP-001',
      'Box',
      10,
      5,
      2,
      13,
      'Baik',
      'APBD / BLUD',
      'Contoh format baris inventaris',
    ],
  ];

  const worksheet = XLSX.utils.aoa_to_sheet(headers);
  worksheet['!cols'] = [
    { wch: 6 },
    { wch: 32 },
    { wch: 16 },
    { wch: 12 },
    { wch: 14 },
    { wch: 10 },
    { wch: 10 },
    { wch: 10 },
    { wch: 16 },
    { wch: 18 },
    { wch: 30 },
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Template Inventaris');
  XLSX.writeFile(workbook, 'template_import_dentalstock.xlsx');
}
