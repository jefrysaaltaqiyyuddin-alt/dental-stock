import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export interface ExportColumn {
  header: string;
  key: string;
  width?: number;
}

export function exportRowsToExcel(
  title: string,
  filename: string,
  columns: ExportColumn[],
  rows: Record<string, string | number>[]
): void {
  const headerRow = columns.map((c) => c.header);
  const bodyRows = rows.map((row) => columns.map((c) => row[c.key] ?? ''));

  const worksheet = XLSX.utils.aoa_to_sheet([
    [title],
    [`Dicetak pada: ${new Date().toLocaleString('id-ID')}`],
    [],
    headerRow,
    ...bodyRows,
  ]);

  worksheet['!cols'] = columns.map((c) => ({ wch: c.width || 18 }));

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Laporan');
  XLSX.writeFile(workbook, filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`);
}

export function exportRowsToPDF(
  title: string,
  subtitle: string,
  filename: string,
  columns: ExportColumn[],
  rows: Record<string, string | number>[]
): void {
  const doc = new jsPDF({
    orientation: columns.length > 7 ? 'landscape' : 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  // Header branding
  doc.setFillColor(22, 59, 101); // Navy #163B65
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 24, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text('DENTALSTOCK - SISTEM MANAJEMEN INVENTARIS GIGI', 14, 11);

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(title, 14, 18);

  doc.setTextColor(55, 65, 81);
  doc.setFontSize(9);
  doc.text(subtitle, 14, 31);
  doc.text(
    `Tanggal Cetak: ${new Date().toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })}`,
    14,
    36
  );

  autoTable(doc, {
    startY: 41,
    head: [columns.map((c) => c.header)],
    body: rows.map((row) => columns.map((c) => String(row[c.key] ?? '-'))),
    styles: {
      fontSize: 8,
      cellPadding: 2.5,
      textColor: [30, 41, 59],
    },
    headStyles: {
      fillColor: [22, 59, 101],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    alternateRowStyles: {
      fillColor: [245, 247, 251],
    },
    margin: { left: 14, right: 14 },
  });

  doc.save(filename.endsWith('.pdf') ? filename : `${filename}.pdf`);
}
