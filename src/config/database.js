const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { createClient } = require('@libsql/client');

const DB_DIR = path.join(__dirname, '..', '..', 'database');
const DB_PATH = path.join(DB_DIR, 'simpas.db');

const TURSO_DATABASE_URL = (process.env.TURSO_DATABASE_URL || '').trim();
const TURSO_AUTH_TOKEN = (process.env.TURSO_AUTH_TOKEN || '').trim();
const isCloudDb = Boolean(TURSO_DATABASE_URL);
const isVercel = Boolean(process.env.VERCEL);

let clientInstance = null;
let initPromise = null;

function getClient() {
  if (clientInstance) return clientInstance;

  if (isCloudDb) {
    clientInstance = createClient({
      url: TURSO_DATABASE_URL,
      authToken: TURSO_AUTH_TOKEN || undefined
    });
    return clientInstance;
  }

  if (isVercel) {
    const err = new Error(
      'Konfigurasi database cloud belum diatur. Tambahkan TURSO_DATABASE_URL dan TURSO_AUTH_TOKEN pada Environment Variables Vercel.'
    );
    err.status = 500;
    throw err;
  }

  // Mode lokal: pastikan folder database tersedia
  if (!fs.existsSync(DB_DIR)) {
    fs.mkdirSync(DB_DIR, { recursive: true });
  }

  clientInstance = createClient({
    url: pathToFileURL(DB_PATH).href
  });
  return clientInstance;
}

function normalizeValue(val) {
  return typeof val === 'bigint' ? Number(val) : val;
}

function normalizeRow(row) {
  if (!row) return null;
  const plain = {};
  for (const key of Object.keys(row)) {
    plain[key] = normalizeValue(row[key]);
  }
  return plain;
}

/**
 * Data master kategori & jenis sampah sesuai spesifikasi SIMPAS (.MD).
 * Tidak ada data dummy pada tabel waste_records agar dashboard selalu mencerminkan data aktual.
 */
const DEFAULT_CATEGORIES = [
  {
    name: 'Organik',
    description: 'Sampah yang mudah terurai secara alami.',
    types: [
      { name: 'Sisa makanan', description: 'Sisa nasi, sayur, buah, dan makanan rumah tangga.' },
      { name: 'Daun', description: 'Dedaunan kering maupun basah.' },
      { name: 'Ranting', description: 'Potongan ranting kecil dan dahan pohon.' },
      { name: 'Sampah kebun', description: 'Rumput, bunga layu, dan limbah tanaman lainnya.' }
    ]
  },
  {
    name: 'Anorganik',
    description: 'Sampah yang sulit terurai namun berpotensi didaur ulang.',
    types: [
      { name: 'Plastik', description: 'Botol plastik, kemasan, kantong plastik.' },
      { name: 'Kertas', description: 'Kertas HVS, koran, majalah, buku.' },
      { name: 'Kardus', description: 'Karton, kotak kemasan, kardus bekas.' },
      { name: 'Kaca', description: 'Botol kaca, pecahan beling yang aman dikemas.' },
      { name: 'Logam', description: 'Besi, aluminium, tembaga, dan logam lain.' },
      { name: 'Kaleng', description: 'Kaleng minuman dan kaleng kemasan makanan.' }
    ]
  },
  {
    name: 'Residu',
    description: 'Sampah yang tidak dapat didaur ulang atau sulit diproses kembali.',
    types: [
      { name: 'Popok', description: 'Popok sekali pakai dan pembalut.' },
      { name: 'Tisu kotor', description: 'Tisu bekas yang sudah terkontaminasi.' },
      { name: 'Sampah campuran', description: 'Sampah tercampur yang tidak bisa dipilah lagi.' },
      { name: 'Material yang tidak dapat didaur ulang', description: 'Styrofoam, kemasan multilayer, dan residu lain.' }
    ]
  },
  {
    name: 'B3',
    description: 'Bahan Berbahaya dan Beracun yang memerlukan penanganan khusus.',
    types: [
      { name: 'Baterai', description: 'Baterai bekas rumah tangga atau elektronik.' },
      { name: 'Lampu', description: 'Lampu neon, CFL, atau lampu LED rusak.' },
      { name: 'Limbah berbahaya rumah tangga', description: 'Kaleng aerosol, obat kedaluwarsa, bahan kimia.' }
    ]
  }
];

const DEFAULT_SETTINGS = [
  { key: 'organization_name', value: 'Unit Pengelola Sampah SIMPAS' },
  { key: 'organization_address', value: 'Alamat Instansi / Bank Sampah' },
  { key: 'manager_name', value: 'Penanggung Jawab Pengelolaan' },
  { key: 'weight_unit', value: 'kg' }
];

async function initializeDatabase() {
  const client = getClient();

  if (!isCloudDb) {
    await client.execute('PRAGMA foreign_keys = ON');
    await client.execute('PRAGMA journal_mode = WAL');
  } else {
    await client.execute('PRAGMA foreign_keys = ON');
  }

  await client.batch(
    [
      `CREATE TABLE IF NOT EXISTS waste_categories (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        category_name TEXT NOT NULL UNIQUE COLLATE NOCASE,
        description TEXT,
        created_at DATETIME DEFAULT (datetime('now', 'localtime'))
      )`,
      `CREATE TABLE IF NOT EXISTS waste_types (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        category_id INTEGER NOT NULL,
        type_name TEXT NOT NULL,
        description TEXT,
        created_at DATETIME DEFAULT (datetime('now', 'localtime')),
        UNIQUE(category_id, type_name),
        FOREIGN KEY (category_id) REFERENCES waste_categories(id) ON DELETE RESTRICT ON UPDATE CASCADE
      )`,
      `CREATE TABLE IF NOT EXISTS waste_records (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        record_date TEXT NOT NULL,
        officer_name TEXT NOT NULL,
        waste_source TEXT NOT NULL,
        category_id INTEGER NOT NULL,
        waste_type_id INTEGER NOT NULL,
        weight_kg REAL NOT NULL CHECK (weight_kg > 0),
        notes TEXT,
        created_at DATETIME DEFAULT (datetime('now', 'localtime')),
        updated_at DATETIME DEFAULT (datetime('now', 'localtime')),
        FOREIGN KEY (category_id) REFERENCES waste_categories(id) ON DELETE RESTRICT ON UPDATE CASCADE,
        FOREIGN KEY (waste_type_id) REFERENCES waste_types(id) ON DELETE RESTRICT ON UPDATE CASCADE
      )`,
      `CREATE TABLE IF NOT EXISTS settings (
        setting_key TEXT PRIMARY KEY,
        setting_value TEXT NOT NULL,
        updated_at DATETIME DEFAULT (datetime('now', 'localtime'))
      )`,
      'CREATE INDEX IF NOT EXISTS idx_waste_records_date ON waste_records(record_date)',
      'CREATE INDEX IF NOT EXISTS idx_waste_records_category ON waste_records(category_id)',
      'CREATE INDEX IF NOT EXISTS idx_waste_records_type ON waste_records(waste_type_id)'
    ],
    'write'
  );

  // Seed kategori & jenis sampah secara idempoten (hanya jika belum ada)
  const countRes = await client.execute('SELECT COUNT(*) AS count FROM waste_categories');
  const categoryCount = Number(countRes.rows[0]?.count || 0);
  if (categoryCount === 0) {
    for (const cat of DEFAULT_CATEGORIES) {
      const catInsert = await client.execute({
        sql: 'INSERT INTO waste_categories (category_name, description) VALUES (?, ?)',
        args: [cat.name, cat.description]
      });
      const categoryId = Number(catInsert.lastInsertRowid);
      const typeStmts = cat.types.map((t) => ({
        sql: 'INSERT INTO waste_types (category_id, type_name, description) VALUES (?, ?, ?)',
        args: [categoryId, t.name, t.description]
      }));
      await client.batch(typeStmts, 'write');
    }
  }

  // Seed pengaturan default jika belum ada
  const settingStmts = DEFAULT_SETTINGS.map((s) => ({
    sql: 'INSERT OR IGNORE INTO settings (setting_key, setting_value) VALUES (?, ?)',
    args: [s.key, s.value]
  }));
  await client.batch(settingStmts, 'write');
}

function ensureDbReady() {
  if (!initPromise) {
    initPromise = initializeDatabase().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}

async function queryAll(sql, args = []) {
  await ensureDbReady();
  const res = await getClient().execute({ sql, args });
  return res.rows.map(normalizeRow);
}

async function queryGet(sql, args = []) {
  await ensureDbReady();
  const res = await getClient().execute({ sql, args });
  return res.rows.length > 0 ? normalizeRow(res.rows[0]) : null;
}

async function execute(sql, args = []) {
  await ensureDbReady();
  const res = await getClient().execute({ sql, args });
  return {
    changes: Number(res.rowsAffected || 0),
    lastInsertRowid: res.lastInsertRowid !== undefined ? Number(res.lastInsertRowid) : null
  };
}

async function batch(statements, mode = 'write') {
  await ensureDbReady();
  return getClient().batch(statements, mode);
}

function getDbMode() {
  return isCloudDb ? 'turso' : 'local';
}

module.exports = {
  DB_PATH,
  DB_DIR,
  isCloudDb,
  getDbMode,
  ensureDbReady,
  queryAll,
  queryGet,
  execute,
  batch
};
