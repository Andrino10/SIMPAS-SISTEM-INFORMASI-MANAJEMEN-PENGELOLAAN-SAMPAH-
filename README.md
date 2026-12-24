# SIMPAS — Sistem Informasi Manajemen Pengelolaan Sampah

Aplikasi web sederhana berbasis **Node.js**, **Express.js**, dan **libSQL / SQLite (Turso-ready)** untuk mencatat, mengelola, menghitung, memantau, dan membuat laporan pengelolaan sampah berdasarkan berat (kg) dan jenis sampah.

## Fitur Utama

1. **Dashboard** — Statistik sampah hari ini, minggu ini, bulan ini, tahun ini, total data pencatatan, jenis sampah paling dominan, grafik perkembangan 14 hari terakhir, grafik komposisi kategori, dan pencatatan terbaru (100% dari database).
2. **Input Data Sampah** — Formulir pencatatan tanggal, nama petugas, lokasi/sumber, kategori, jenis sampah (dinamis mengikuti kategori induk), berat (kg), dan keterangan opsional dengan validasi frontend & backend.
3. **Data Sampah (Manajemen Data)** — Tabel seluruh data dengan fitur pencarian, filter tanggal, filter kategori, filter jenis sampah, pengurutan terbaru/terlama, edit data (modal), dan hapus data dengan konfirmasi.
4. **Kategori Sampah** — Kelola kategori induk (Organik, Anorganik, Residu, B3) dan jenis-jenis sampah di dalamnya.
5. **Laporan** — Rekapitulasi **Mingguan**, **Bulanan**, **Tahunan**, dan **Rentang Khusus** lengkap dengan perbandingan periode sebelumnya, grafik harian/bulanan, rincian kategori & jenis, **Export PDF**, **Export Excel (.xlsx)**, dan **Cetak Laporan**.
6. **Pengaturan & Backup** — Ubah identitas instansi/unit untuk kop laporan, lihat status database (`SQLite Lokal` / `Turso Cloud`), dan unduh backup data dalam format **`.json`**.

## Teknologi

- **Frontend:** HTML5, CSS3, JavaScript (Vanilla), Responsive Web Design
- **Backend:** Node.js & Express.js
- **Database:** `@libsql/client`
  - **Lokal:** file SQLite `database/simpas.db` (otomatis jika `TURSO_DATABASE_URL` tidak diisi)
  - **Vercel / Cloud:** **Turso (libSQL)** agar data persisten di lingkungan serverless
- **Grafik & Ikon:** Chart.js & Lucide Icons (disajikan lokal dari `node_modules`)
- **Export:** ExcelJS (`.xlsx`) & jsPDF + AutoTable (`.pdf`)

## Cara Menjalankan di Lokal

1. Masuk ke folder project:
   ```bash
   cd BANK-SAMPAH
   ```
2. Install dependensi:
   ```bash
   npm install
   ```
3. Jalankan aplikasi:
   ```bash
   npm start
   ```
   *(Mode pengembangan dengan auto-reload: `npm run dev`)*
4. Buka browser dan akses `http://localhost:3000`.

Database `database/simpas.db` akan dibuat dan di-seed otomatis (4 kategori standar & 17 jenis sampah awal, tanpa data dummy pada pencatatan).

## Cara Deploy ke Vercel (dengan Turso Cloud)

1. **Buat database gratis di [Turso](https://turso.tech)** (atau via CLI `turso db create simpas`).
2. Ambil **Database URL** dan buat **Auth Token**:
   ```bash
   turso db show simpas --url
   turso db tokens create simpas
   ```
3. Push project ini ke **GitHub** (pastikan `.env` dan `node_modules/` sudah di-ignore oleh `.gitignore`).
4. Buka **[Vercel](https://vercel.com)** → **Add New Project** → pilih repository Anda.
5. Sebelum menekan **Deploy**, tambahkan **Environment Variables**:
   - `TURSO_DATABASE_URL` → isi URL dari Turso (`libsql://...`)
   - `TURSO_AUTH_TOKEN` → isi token dari Turso
6. Klik **Deploy**. Tabel & data master kategori akan otomatis dibuat pada request pertama.

Lihat contoh variabel lingkungan di `.env.example`.

## Pengujian Otomatis

```bash
npm test
```

## Struktur Folder

```text
BANK-SAMPAH/
├── api/
│   └── index.js            # Entry point Serverless Function untuk Vercel
├── app.js                  # Aplikasi Express (dipakai lokal & Vercel)
├── vercel.json             # Konfigurasi routing & bundling Vercel
├── .env.example            # Contoh environment variables Turso
├── package.json
├── README.md
├── database/
│   └── simpas.db           # Database SQLite lokal (otomatis saat mode lokal)
├── public/
│   ├── assets/             # Logo SVG
│   ├── css/                # Stylesheet responsif & print
│   └── js/                 # Script frontend setiap halaman
├── src/
│   ├── config/             # Konfigurasi @libsql/client (lokal / Turso)
│   ├── controllers/        # Handler request API (async)
│   ├── models/             # Query database (parameterized, async)
│   ├── routes/             # Routing halaman & REST API
│   ├── services/           # Logika laporan & export Excel
│   └── utils/              # Validasi input & pembulatan berat
├── test/
│   └── verify.js           # Pengujian otomatis end-to-end
└── views/
    ├── dashboard/
    ├── input/
    ├── records/
    ├── categories/
    ├── reports/
    └── settings/
```
