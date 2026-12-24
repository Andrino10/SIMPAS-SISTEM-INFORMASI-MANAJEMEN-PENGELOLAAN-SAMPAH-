const ExcelJS = require('exceljs');

const GREEN_HEADER = 'FF15803D';
const LIGHT_GREEN = 'FFDCFCE7';
const SOFT_GRAY = 'FFF3F4F6';
const BORDER_COLOR = 'FFD1D5DB';

function applyThinBorder(cell) {
  cell.border = {
    top: { style: 'thin', color: { argb: BORDER_COLOR } },
    left: { style: 'thin', color: { argb: BORDER_COLOR } },
    bottom: { style: 'thin', color: { argb: BORDER_COLOR } },
    right: { style: 'thin', color: { argb: BORDER_COLOR } }
  };
}

function styleHeaderRow(row) {
  row.eachCell((cell) => {
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: GREEN_HEADER }
    };
    cell.font = { color: { argb: 'FFFFFFFF' }, bold: true, size: 11 };
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
    applyThinBorder(cell);
  });
  row.height = 24;
}

/**
 * Menghasilkan buffer file Excel (.xlsx) dari objek laporan SIMPAS.
 */
async function buildReportWorkbook(report, settings = {}) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'SIMPAS';
  workbook.created = new Date();

  const orgName = settings.organization_name || 'Unit Pengelola Sampah SIMPAS';
  const orgAddress = settings.organization_address || '';

  // Sheet 1: Ringkasan & Rekapitulasi
  const summarySheet = workbook.addWorksheet('Ringkasan Laporan');
  summarySheet.columns = [
    { width: 6 },
    { width: 32 },
    { width: 18 },
    { width: 16 },
    { width: 16 }
  ];

  // Judul Instansi
  summarySheet.mergeCells('A1:E1');
  const titleCell = summarySheet.getCell('A1');
  titleCell.value = report.title.toUpperCase();
  titleCell.font = { bold: true, size: 15, color: { argb: 'FF14532D' } };
  titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
  summarySheet.getRow(1).height = 28;

  summarySheet.mergeCells('A2:E2');
  const orgCell = summarySheet.getCell('A2');
  orgCell.value = orgAddress ? `${orgName} — ${orgAddress}` : orgName;
  orgCell.font = { size: 11, color: { argb: 'FF4B5563' } };
  orgCell.alignment = { horizontal: 'center', vertical: 'middle' };

  summarySheet.mergeCells('A3:E3');
  const periodCell = summarySheet.getCell('A3');
  periodCell.value = `Periode: ${report.period_label} (${report.start_date} s.d. ${report.end_date})`;
  periodCell.font = { bold: true, size: 11, color: { argb: 'FF1F2937' } };
  periodCell.alignment = { horizontal: 'center', vertical: 'middle' };
  summarySheet.getRow(3).height = 22;

  // Kotak Statistik Utama
  summarySheet.addRow([]);
  const statHeader = summarySheet.addRow(['', 'Total Berat Sampah (kg)', 'Jumlah Pencatatan', 'Periode Sebelumnya', 'Perubahan']);
  styleHeaderRow(statHeader);

  const statRow = summarySheet.addRow([
    '',
    report.total_weight,
    report.total_records,
    report.comparison ? report.comparison.previous_total : '-',
    report.comparison
      ? `${report.comparison.difference >= 0 ? '+' : ''}${report.comparison.difference} kg (${report.comparison.percentage_change}%)`
      : '-'
  ]);
  statRow.getCell(2).numFmt = '#,##0.00';
  if (report.comparison) statRow.getCell(4).numFmt = '#,##0.00';
  statRow.eachCell((cell, colNum) => {
    if (colNum >= 2) {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: LIGHT_GREEN } };
      cell.font = { bold: true, color: { argb: 'FF14532D' } };
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
      applyThinBorder(cell);
    }
  });
  statRow.height = 24;

  // Rekap Kategori
  summarySheet.addRow([]);
  const catSectionTitle = summarySheet.addRow(['', 'REKAPITULASI BERDASARKAN KATEGORI']);
  catSectionTitle.getCell(2).font = { bold: true, size: 12, color: { argb: 'FF14532D' } };

  const catHeader = summarySheet.addRow(['No', 'Kategori Sampah', 'Total Berat (kg)', 'Jumlah Data', 'Persentase (%)']);
  styleHeaderRow(catHeader);

  report.category_summary.forEach((cat, idx) => {
    const row = summarySheet.addRow([
      idx + 1,
      cat.category_name,
      cat.total_weight,
      cat.record_count,
      cat.percentage
    ]);
    row.getCell(1).alignment = { horizontal: 'center' };
    row.getCell(3).numFmt = '#,##0.00';
    row.getCell(4).alignment = { horizontal: 'center' };
    row.getCell(5).numFmt = '0.00"%"';
    row.eachCell((cell) => applyThinBorder(cell));
  });

  const catTotalRow = summarySheet.addRow([
    '',
    'TOTAL',
    report.total_weight,
    report.total_records,
    report.total_weight > 0 ? 100 : 0
  ]);
  catTotalRow.getCell(3).numFmt = '#,##0.00';
  catTotalRow.getCell(4).alignment = { horizontal: 'center' };
  catTotalRow.getCell(5).numFmt = '0.00"%"';
  catTotalRow.eachCell((cell) => {
    cell.font = { bold: true };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: SOFT_GRAY } };
    applyThinBorder(cell);
  });

  // Rekap Jenis Sampah
  summarySheet.addRow([]);
  const typeSectionTitle = summarySheet.addRow(['', 'RINCIAN BERDASARKAN JENIS SAMPAH']);
  typeSectionTitle.getCell(2).font = { bold: true, size: 12, color: { argb: 'FF14532D' } };

  const typeHeader = summarySheet.addRow(['No', 'Jenis Sampah', 'Kategori', 'Total Berat (kg)', 'Persentase (%)']);
  styleHeaderRow(typeHeader);

  if (report.type_summary.length === 0) {
    const emptyRow = summarySheet.addRow(['-', 'Belum ada data pencatatan pada periode ini.', '-', 0, 0]);
    emptyRow.eachCell((cell) => applyThinBorder(cell));
  } else {
    report.type_summary.forEach((item, idx) => {
      const row = summarySheet.addRow([
        idx + 1,
        item.type_name,
        item.category_name,
        item.total_weight,
        item.percentage
      ]);
      row.getCell(1).alignment = { horizontal: 'center' };
      row.getCell(4).numFmt = '#,##0.00';
      row.getCell(5).numFmt = '0.00"%"';
      row.eachCell((cell) => applyThinBorder(cell));
    });
  }

  // Sheet 2: Detail Transaksi Pencatatan
  const detailSheet = workbook.addWorksheet('Detail Pencatatan');
  detailSheet.columns = [
    { width: 6 },
    { width: 14 },
    { width: 22 },
    { width: 24 },
    { width: 16 },
    { width: 24 },
    { width: 14 },
    { width: 32 }
  ];

  detailSheet.mergeCells('A1:H1');
  const dTitle = detailSheet.getCell('A1');
  dTitle.value = `DETAIL PENCATATAN SAMPAH (${report.period_label})`;
  dTitle.font = { bold: true, size: 13, color: { argb: 'FF14532D' } };
  dTitle.alignment = { horizontal: 'center', vertical: 'middle' };
  detailSheet.getRow(1).height = 24;

  const detailHeader = detailSheet.addRow([
    'No',
    'Tanggal',
    'Nama Petugas',
    'Lokasi / Sumber',
    'Kategori',
    'Jenis Sampah',
    'Berat (kg)',
    'Keterangan'
  ]);
  styleHeaderRow(detailHeader);

  if (report.records.length === 0) {
    const emptyRow = detailSheet.addRow(['-', '-', 'Belum ada data pencatatan pada periode ini.', '-', '-', '-', 0, '-']);
    emptyRow.eachCell((cell) => applyThinBorder(cell));
  } else {
    report.records.forEach((rec, idx) => {
      const row = detailSheet.addRow([
        idx + 1,
        rec.record_date,
        rec.officer_name,
        rec.waste_source,
        rec.category_name,
        rec.type_name,
        rec.weight_kg,
        rec.notes || '-'
      ]);
      row.getCell(1).alignment = { horizontal: 'center' };
      row.getCell(2).alignment = { horizontal: 'center' };
      row.getCell(7).numFmt = '#,##0.00';
      row.eachCell((cell) => applyThinBorder(cell));
    });

    const totalRow = detailSheet.addRow([
      '',
      '',
      '',
      '',
      '',
      'TOTAL BERAT',
      report.total_weight,
      ''
    ]);
    totalRow.getCell(7).numFmt = '#,##0.00';
    totalRow.eachCell((cell) => {
      cell.font = { bold: true };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: LIGHT_GREEN } };
      applyThinBorder(cell);
    });
  }

  return workbook;
}

module.exports = {
  buildReportWorkbook
};
