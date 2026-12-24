const assert = require('assert');
const http = require('http');
const app = require('../app');
const { ensureDbReady, queryAll, execute, batch } = require('../src/config/database');
const { getTodayDateString } = require('../src/utils/validators');

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${port}` });
    });
  });
}

async function runTests() {
  await ensureDbReady();
  const { server, baseUrl } = await startServer();
  const createdRecordIds = [];
  const createdTypeIds = [];
  const createdCategoryIds = [];
  let originalSettings = null;
  let passed = 0;

  async function test(name, fn) {
    try {
      await fn();
      passed += 1;
      console.log(`  [PASS] ${name}`);
    } catch (err) {
      console.error(`  [FAIL] ${name}`);
      throw err;
    }
  }

  try {
    console.log('Menjalankan pengujian otomatis SIMPAS...\n');

    // Simpan settings awal untuk dipulihkan kembali setelah test
    originalSettings = await queryAll('SELECT setting_key, setting_value FROM settings');

    // 1. Halaman HTML
    const pages = ['/', '/input', '/records', '/categories', '/reports', '/settings'];
    for (const page of pages) {
      await test(`Halaman ${page} dapat diakses (HTTP 200)`, async () => {
        const res = await fetch(`${baseUrl}${page}`);
        assert.strictEqual(res.status, 200);
        const html = await res.text();
        assert.ok(html.includes('SIMPAS'), `Halaman ${page} tidak mengandung judul SIMPAS`);
      });
    }

    // 2. Vendor frontend offline
    const vendors = ['/vendor/chart.js', '/vendor/lucide.js', '/vendor/jspdf.js', '/vendor/jspdf-autotable.js'];
    for (const vendor of vendors) {
      await test(`Asset vendor ${vendor} tersedia (HTTP 200)`, async () => {
        const res = await fetch(`${baseUrl}${vendor}`);
        assert.strictEqual(res.status, 200);
      });
    }

    // 3. Master kategori & jenis sampah
    let categories = [];
    let types = [];
    await test('Master kategori & jenis sampah ter-seed sesuai spesifikasi', async () => {
      const catRes = await fetch(`${baseUrl}/api/categories`);
      assert.strictEqual(catRes.status, 200);
      const catJson = await catRes.json();
      assert.strictEqual(catJson.success, true);
      categories = catJson.data;
      assert.ok(categories.length >= 4, 'Harus memiliki minimal 4 kategori');
      const names = categories.map((c) => c.category_name);
      for (const required of ['Organik', 'Anorganik', 'Residu', 'B3']) {
        assert.ok(names.includes(required), `Kategori ${required} tidak ditemukan`);
      }

      const typeRes = await fetch(`${baseUrl}/api/waste-types`);
      const typeJson = await typeRes.json();
      types = typeJson.data;
      assert.ok(types.length >= 17, 'Harus memiliki minimal 17 jenis sampah');
    });

    const organik = categories.find((c) => c.category_name === 'Organik');
    const anorganik = categories.find((c) => c.category_name === 'Anorganik');
    const sisaMakanan = types.find((t) => t.category_id === organik.id && t.type_name === 'Sisa makanan');
    const plastik = types.find((t) => t.category_id === anorganik.id && t.type_name === 'Plastik');
    const today = getTodayDateString();

    // 4. Validasi input
    await test('Validasi menolak berat nol/negatif dan pasangan kategori-jenis tidak cocok', async () => {
      const badWeight = await fetch(`${baseUrl}/api/waste-records`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          record_date: today,
          officer_name: 'Tester',
          waste_source: 'Ruang Uji',
          category_id: organik.id,
          waste_type_id: sisaMakanan.id,
          weight_kg: -5
        })
      });
      assert.strictEqual(badWeight.status, 400);

      const zeroWeight = await fetch(`${baseUrl}/api/waste-records`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          record_date: today,
          officer_name: 'Tester',
          waste_source: 'Ruang Uji',
          category_id: organik.id,
          waste_type_id: sisaMakanan.id,
          weight_kg: 0
        })
      });
      assert.strictEqual(zeroWeight.status, 400);

      const mismatch = await fetch(`${baseUrl}/api/waste-records`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          record_date: today,
          officer_name: 'Tester',
          waste_source: 'Ruang Uji',
          category_id: organik.id,
          waste_type_id: plastik.id,
          weight_kg: 2.5
        })
      });
      assert.strictEqual(mismatch.status, 400);
    });

    // 5. CRUD data sampah
    let rec1Id;
    let rec2Id;
    await test('CRUD data pencatatan sampah (POST, GET, PUT, DELETE)', async () => {
      const create1 = await fetch(`${baseUrl}/api/waste-records`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          record_date: today,
          officer_name: '__VERIFY_PETUGAS_A__',
          waste_source: 'Kantin Uji',
          category_id: organik.id,
          waste_type_id: sisaMakanan.id,
          weight_kg: 3.25,
          notes: 'Pengujian otomatis 1'
        })
      });
      assert.strictEqual(create1.status, 201);
      const j1 = await create1.json();
      rec1Id = j1.data.id;
      createdRecordIds.push(rec1Id);

      const create2 = await fetch(`${baseUrl}/api/waste-records`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          record_date: today,
          officer_name: '__VERIFY_PETUGAS_B__',
          waste_source: 'Gedung Uji',
          category_id: anorganik.id,
          waste_type_id: plastik.id,
          weight_kg: 6.75,
          notes: 'Pengujian otomatis 2'
        })
      });
      assert.strictEqual(create2.status, 201);
      const j2 = await create2.json();
      rec2Id = j2.data.id;
      createdRecordIds.push(rec2Id);

      const listRes = await fetch(`${baseUrl}/api/waste-records?search=__VERIFY_PETUGAS_`);
      const listJson = await listRes.json();
      assert.strictEqual(listJson.summary.total_records, 2);
      assert.strictEqual(listJson.summary.total_weight, 10);

      const updRes = await fetch(`${baseUrl}/api/waste-records/${rec1Id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          record_date: today,
          officer_name: '__VERIFY_PETUGAS_A__',
          waste_source: 'Kantin Uji Diubah',
          category_id: organik.id,
          waste_type_id: sisaMakanan.id,
          weight_kg: 5.25,
          notes: 'Updated'
        })
      });
      assert.strictEqual(updRes.status, 200);
      const updJson = await updRes.json();
      assert.strictEqual(updJson.data.weight_kg, 5.25);
    });

    // 6. Dashboard aktual
    await test('Dashboard menghitung total berat dan jenis dominan dengan akurat', async () => {
      const res = await fetch(`${baseUrl}/api/dashboard`);
      assert.strictEqual(res.status, 200);
      const { data } = await res.json();
      assert.ok(data.stats.today_weight >= 12);
      assert.ok(data.stats.dominant_type !== null);
      assert.strictEqual(data.trend.values.length, 14);
    });

    // 7. Laporan mingguan, bulanan, tahunan, custom
    const [yr, mo] = today.split('-');
    const reportQueries = [
      `type=weekly&date=${today}`,
      `type=monthly&month=${Number(mo)}&year=${yr}`,
      `type=yearly&year=${yr}`,
      `type=custom&start_date=${today}&end_date=${today}`
    ];
    for (const q of reportQueries) {
      await test(`Endpoint laporan /api/reports?${q} berfungsi`, async () => {
        const res = await fetch(`${baseUrl}/api/reports?${q}`);
        assert.strictEqual(res.status, 200);
        const { data } = await res.json();
        assert.ok(data.total_weight >= 12);
        assert.ok(Array.isArray(data.category_summary));
        assert.ok(Array.isArray(data.type_summary));
        assert.ok(Array.isArray(data.records));
      });
    }

    // 8. Export Excel
    await test('Export Excel menghasilkan file .xlsx yang valid', async () => {
      const res = await fetch(`${baseUrl}/api/reports/export/excel?type=weekly&date=${today}`);
      assert.strictEqual(res.status, 200);
      const ct = res.headers.get('content-type') || '';
      assert.ok(ct.includes('spreadsheetml.sheet'), `Content-type tidak sesuai: ${ct}`);
      const buf = Buffer.from(await res.arrayBuffer());
      assert.strictEqual(buf[0], 0x50);
      assert.strictEqual(buf[1], 0x4b);
      assert.ok(buf.length > 2000, 'Ukuran file Excel terlalu kecil');
    });

    // 9. CRUD Kategori & Jenis Sampah
    await test('CRUD kategori & jenis sampah serta proteksi hapus', async () => {
      const catRes = await fetch(`${baseUrl}/api/categories`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category_name: '__TEST_CAT__', description: 'Kategori uji' })
      });
      assert.strictEqual(catRes.status, 201);
      const catId = (await catRes.json()).data.id;
      createdCategoryIds.push(catId);

      // Uji duplikat kategori (UNIQUE constraint)
      const dupCat = await fetch(`${baseUrl}/api/categories`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category_name: '__TEST_CAT__', description: 'Duplikat' })
      });
      assert.strictEqual(dupCat.status, 409);

      const typeRes = await fetch(`${baseUrl}/api/waste-types`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category_id: catId, type_name: '__TEST_TYPE__', description: 'Jenis uji' })
      });
      assert.strictEqual(typeRes.status, 201);
      const typeId = (await typeRes.json()).data.id;
      createdTypeIds.push(typeId);

      // Kategori yang masih memiliki jenis tidak boleh dihapus
      const delCatBlocked = await fetch(`${baseUrl}/api/categories/${catId}`, { method: 'DELETE' });
      assert.strictEqual(delCatBlocked.status, 409);

      const delType = await fetch(`${baseUrl}/api/waste-types/${typeId}`, { method: 'DELETE' });
      assert.strictEqual(delType.status, 200);
      createdTypeIds.pop();

      const delCat = await fetch(`${baseUrl}/api/categories/${catId}`, { method: 'DELETE' });
      assert.strictEqual(delCat.status, 200);
      createdCategoryIds.pop();
    });

    // 10. Pengaturan & Backup JSON
    await test('Pengaturan dapat diubah dan backup JSON valid', async () => {
      const upd = await fetch(`${baseUrl}/api/settings`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          organization_name: 'Unit Uji SIMPAS',
          organization_address: 'Jl. Pengujian No. 1',
          manager_name: 'Admin Uji'
        })
      });
      assert.strictEqual(upd.status, 200);

      const getRes = await fetch(`${baseUrl}/api/settings`);
      const getJson = await getRes.json();
      assert.strictEqual(getJson.data.organization_name, 'Unit Uji SIMPAS');
      assert.ok(getJson.stats.db_mode === 'local' || getJson.stats.db_mode === 'turso');

      const backupRes = await fetch(`${baseUrl}/api/settings/backup`);
      assert.strictEqual(backupRes.status, 200);
      const backupJson = await backupRes.json();
      assert.strictEqual(backupJson.app, 'SIMPAS');
      assert.ok(Array.isArray(backupJson.tables.waste_categories));
      assert.ok(Array.isArray(backupJson.tables.waste_types));
      assert.ok(Array.isArray(backupJson.tables.waste_records));
      assert.ok(Array.isArray(backupJson.tables.settings));
    });

    // 11. Hapus data uji
    await test('Menghapus data pencatatan uji melalui API DELETE', async () => {
      for (const id of [rec1Id, rec2Id]) {
        const del = await fetch(`${baseUrl}/api/waste-records/${id}`, { method: 'DELETE' });
        assert.strictEqual(del.status, 200);
      }
      createdRecordIds.length = 0;
    });

    console.log(`\nSemua ${passed} pengujian berhasil lulus!`);
  } finally {
    for (const id of createdRecordIds) {
      await execute('DELETE FROM waste_records WHERE id = ?', [id]);
    }
    for (const id of createdTypeIds) {
      await execute('DELETE FROM waste_types WHERE id = ?', [id]);
    }
    for (const id of createdCategoryIds) {
      await execute('DELETE FROM waste_categories WHERE id = ?', [id]);
    }
    if (originalSettings) {
      await batch(
        originalSettings.map((row) => ({
          sql: 'INSERT INTO settings (setting_key, setting_value) VALUES (?, ?) ON CONFLICT(setting_key) DO UPDATE SET setting_value = excluded.setting_value',
          args: [row.setting_key, row.setting_value]
        })),
        'write'
      );
    }
    server.close();
  }
}

runTests().catch((err) => {
  console.error('\nPengujian gagal:', err.message);
  process.exit(1);
});
