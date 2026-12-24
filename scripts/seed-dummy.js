/**
 * Script untuk mengisi data contoh (dummy) SIMPAS agar grafik Dashboard & Laporan terlihat jelas.
 * Mendukung SQLite lokal maupun Turso Cloud (jika TURSO_DATABASE_URL diatur).
 *
 * Penggunaan:
 *   npm run seed            -> isi data contoh (hanya jika tabel waste_records masih kosong)
 *   node scripts/seed-dummy.js --force -> tambahkan data contoh meski sudah ada data
 */
const { ensureDbReady, queryAll, queryGet, batch, getDbMode } = require('../src/config/database');

function formatLocalDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function daysAgo(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return formatLocalDate(d);
}

function monthsAgo(n, dayOfMonth = 12) {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - n);
  const lastDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(dayOfMonth, lastDay));
  return formatLocalDate(d);
}

const SAMPLE_RECORDS = [
  // Hari ini (daysAgo 0)
  { date: daysAgo(0), officer: 'Luthfi', source: 'WONOSARI', category: 'Organik', type: 'Sisa makanan', weight: 14.5, notes: 'Sisa makan siang terpilah' },
  { date: daysAgo(0), officer: 'Dewi', source: 'LAMBANG SARI V', category: 'Anorganik', type: 'Plastik', weight: 8.25, notes: 'Botol plastik bersih' },
  { date: daysAgo(0), officer: 'Andri', source: 'REJOSARI', category: 'Residu', type: 'Tisu kotor', weight: 2.4, notes: 'Sudah dikemas kantong terpisah' },

  // Dalam minggu ini / 14 hari terakhir
  { date: daysAgo(1), officer: 'Airlangga', source: 'LAMBANG SARI I', category: 'Organik', type: 'Daun', weight: 11.75, notes: 'Daun kering hasil sapuan pagi' },
  { date: daysAgo(1), officer: 'Seno', source: 'LAMBANG SARI II', category: 'Anorganik', type: 'Kardus', weight: 16.0, notes: 'Kardus kemasan dilipat rapi' },
  { date: daysAgo(2), officer: 'Luthfi', source: 'LAMBANG SARI III', category: 'Anorganik', type: 'Kaleng', weight: 4.5, notes: 'Kaleng minuman bekas' },
  { date: daysAgo(2), officer: 'Dewi', source: 'WONOSARI', category: 'B3', type: 'Baterai', weight: 1.2, notes: 'Baterai bekas jam & remote' },
  { date: daysAgo(3), officer: 'Andri', source: 'LAMBANG SARI V', category: 'Organik', type: 'Sisa makanan', weight: 12.3, notes: 'Limbah sayur dan buah' },
  { date: daysAgo(3), officer: 'Airlangga', source: 'REJOSARI', category: 'Anorganik', type: 'Kertas', weight: 9.8, notes: 'Kertas arsip bekas' },
  { date: daysAgo(4), officer: 'Seno', source: 'WONOSARI', category: 'Organik', type: 'Ranting', weight: 15.6, notes: 'Hasil pemangkasan pohon' },
  { date: daysAgo(5), officer: 'Dewi', source: 'LAMBANG SARI I', category: 'Residu', type: 'Popok', weight: 6.75, notes: 'Limbah residu harian' },
  { date: daysAgo(6), officer: 'Luthfi', source: 'LAMBANG SARI II', category: 'Anorganik', type: 'Kaca', weight: 5.4, notes: 'Botol sirup kaca utuh' },
  { date: daysAgo(7), officer: 'Andri', source: 'LAMBANG SARI III', category: 'Anorganik', type: 'Logam', weight: 7.9, notes: 'Potongan besi & aluminium' },
  { date: daysAgo(8), officer: 'Airlangga', source: 'REJOSARI', category: 'Organik', type: 'Sampah kebun', weight: 13.2, notes: 'Potongan rumput basah' },
  { date: daysAgo(9), officer: 'Seno', source: 'LAMBANG SARI V', category: 'B3', type: 'Lampu', weight: 1.85, notes: 'Lampu neon & LED rusak' },
  { date: daysAgo(10), officer: 'Luthfi', source: 'WONOSARI', category: 'Residu', type: 'Sampah campuran', weight: 8.1, notes: 'Tidak dapat dipilah lagi' },
  { date: daysAgo(11), officer: 'Dewi', source: 'REJOSARI', category: 'Organik', type: 'Sisa makanan', weight: 10.4, notes: 'Sisa produksi dapur' },
  { date: daysAgo(12), officer: 'Andri', source: 'LAMBANG SARI I', category: 'Anorganik', type: 'Plastik', weight: 6.65, notes: 'Kemasan galon & botol' },
  { date: daysAgo(13), officer: 'Airlangga', source: 'LAMBANG SARI II', category: 'Anorganik', type: 'Kardus', weight: 11.2, notes: 'Kardus pengiriman mingguan' },

  // Bulan lalu (untuk perbandingan bulanan)
  { date: monthsAgo(1, 5), officer: 'Seno', source: 'LAMBANG SARI III', category: 'Organik', type: 'Sisa makanan', weight: 22.5, notes: 'Rekap awal bulan lalu' },
  { date: monthsAgo(1, 10), officer: 'Luthfi', source: 'LAMBANG SARI V', category: 'Anorganik', type: 'Kertas', weight: 14.2, notes: 'Arsip bulanan' },
  { date: monthsAgo(1, 15), officer: 'Dewi', source: 'WONOSARI', category: 'Residu', type: 'Material yang tidak dapat didaur ulang', weight: 9.5, notes: 'Styrofoam & kemasan multilayer' },
  { date: monthsAgo(1, 20), officer: 'Andri', source: 'REJOSARI', category: 'B3', type: 'Limbah berbahaya rumah tangga', weight: 2.35, notes: 'Kaleng aerosol kosong' },
  { date: monthsAgo(1, 25), officer: 'Airlangga', source: 'LAMBANG SARI I', category: 'Organik', type: 'Daun', weight: 18.75, notes: 'Kerja bakti bulanan' },

  // Beberapa bulan sebelumnya (untuk grafik laporan tahunan)
  { date: monthsAgo(2, 14), officer: 'Luthfi', source: 'LAMBANG SARI II', category: 'Anorganik', type: 'Plastik', weight: 26.4, notes: 'Setoran warga bulanan' },
  { date: monthsAgo(3, 12), officer: 'Dewi', source: 'LAMBANG SARI III', category: 'Organik', type: 'Sisa makanan', weight: 31.0, notes: 'Data pencatatan bulanan' },
  { date: monthsAgo(4, 18), officer: 'Andri', source: 'WONOSARI', category: 'Anorganik', type: 'Kardus', weight: 24.8, notes: 'Bongkar muat warga' },
  { date: monthsAgo(5, 11), officer: 'Airlangga', source: 'LAMBANG SARI V', category: 'Organik', type: 'Sampah kebun', weight: 28.5, notes: 'Perapihan kebun' },
  { date: monthsAgo(6, 16), officer: 'Seno', source: 'REJOSARI', category: 'Residu', type: 'Sampah campuran', weight: 15.2, notes: 'Pengangkutan rutin' },
  { date: monthsAgo(7, 9), officer: 'Luthfi', source: 'LAMBANG SARI I', category: 'Anorganik', type: 'Kertas', weight: 19.6, notes: 'Daur ulang dokumen lama' },
  { date: monthsAgo(8, 20), officer: 'Dewi', source: 'LAMBANG SARI II', category: 'B3', type: 'Baterai', weight: 3.1, notes: 'Pengumpulan limbah B3' },
  { date: monthsAgo(9, 15), officer: 'Seno', source: 'LAMBANG SARI III', category: 'Anorganik', type: 'Kaleng', weight: 17.4, notes: 'Setoran kolektif' }
];

async function runSeed() {
  const force = process.argv.includes('--force');
  await ensureDbReady();

  const existingRow = await queryGet('SELECT COUNT(*) AS count FROM waste_records');
  const existingCount = Number(existingRow?.count || 0);

  if (existingCount > 0 && !force) {
    console.log(`Tabel waste_records sudah berisi ${existingCount} data. Lewati seed.`);
    console.log('Gunakan "node scripts/seed-dummy.js --force" jika ingin tetap menambahkan data contoh.');
    return;
  }

  const categories = await queryAll('SELECT id, category_name FROM waste_categories');
  const types = await queryAll('SELECT id, category_id, type_name FROM waste_types');

  const categoryMap = new Map(categories.map((c) => [c.category_name.toLowerCase(), c.id]));
  const typeMap = new Map(
    types.map((t) => [`${t.category_id}::${t.type_name.toLowerCase()}`, t.id])
  );

  const statements = [];
  for (const item of SAMPLE_RECORDS) {
    const categoryId = categoryMap.get(item.category.toLowerCase());
    if (!categoryId) {
      throw new Error(`Kategori "${item.category}" tidak ditemukan di database.`);
    }
    const typeId = typeMap.get(`${categoryId}::${item.type.toLowerCase()}`);
    if (!typeId) {
      throw new Error(`Jenis sampah "${item.type}" pada kategori "${item.category}" tidak ditemukan.`);
    }

    statements.push({
      sql: `INSERT INTO waste_records
        (record_date, officer_name, waste_source, category_id, waste_type_id, weight_kg, notes)
        VALUES (?, ?, ?, ?, ?, ?, ?)`,
      args: [item.date, item.officer, item.source, categoryId, typeId, item.weight, item.notes]
    });
  }

  await batch(statements, 'write');
  console.log(`Berhasil menambahkan ${statements.length} data contoh (mode: ${getDbMode()})!`);
}

runSeed().catch((err) => {
  console.error('Gagal mengisi data contoh:', err.message);
  process.exit(1);
});
