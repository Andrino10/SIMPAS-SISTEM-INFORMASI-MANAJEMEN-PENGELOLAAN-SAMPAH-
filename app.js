const express = require('express');
const path = require('path');

const { ensureDbReady } = require('./src/config/database');
const apiRoutes = require('./src/routes/api');
const pageRoutes = require('./src/routes/pages');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware parsing JSON & form URL-encoded
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

// Static assets aplikasi
app.use(express.static(path.join(__dirname, 'public')));

// Sajikan library frontend secara lokal dari node_modules agar tetap berjalan offline & di Vercel
app.get('/vendor/chart.js', (req, res) => {
  res.sendFile(path.join(__dirname, 'node_modules', 'chart.js', 'dist', 'chart.umd.min.js'));
});
app.get('/vendor/lucide.js', (req, res) => {
  res.sendFile(path.join(__dirname, 'node_modules', 'lucide', 'dist', 'umd', 'lucide.min.js'));
});
app.get('/vendor/jspdf.js', (req, res) => {
  res.sendFile(path.join(__dirname, 'node_modules', 'jspdf', 'dist', 'jspdf.umd.min.js'));
});
app.get('/vendor/jspdf-autotable.js', (req, res) => {
  res.sendFile(path.join(__dirname, 'node_modules', 'jspdf-autotable', 'dist', 'jspdf.plugin.autotable.min.js'));
});

// Pastikan database siap (terutama saat cold-start serverless di Vercel)
app.use('/api', async (req, res, next) => {
  try {
    await ensureDbReady();
    next();
  } catch (err) {
    next(err);
  }
});

// Routes API & Halaman
app.use('/api', apiRoutes);
app.use('/', pageRoutes);

// 404 handler untuk endpoint API yang tidak ditemukan
app.use('/api/*', (req, res) => {
  res.status(404).json({
    success: false,
    message: 'Endpoint API tidak ditemukan.'
  });
});

// 404 fallback untuk halaman
app.use((req, res) => {
  res.status(404).redirect('/');
});

// Centralized error handler
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error('[SIMPAS ERROR]', err);
  const status = err.status || 500;
  const message =
    status >= 500
      ? (err.message && err.message.includes('TURSO_DATABASE_URL')
          ? err.message
          : 'Terjadi kesalahan pada server atau database.')
      : err.message;

  if (req.path.startsWith('/api/')) {
    return res.status(status).json({ success: false, message });
  }
  res.status(status).send(`<h1>${status}</h1><p>${message}</p><a href="/">Kembali ke Dashboard</a>`);
});

if (require.main === module) {
  ensureDbReady()
    .then(() => {
      app.listen(PORT, () => {
        console.log('==============================================');
        console.log('  SIMPAS berhasil dijalankan!');
        console.log(`  Akses aplikasi di: http://localhost:${PORT}`);
        console.log('==============================================');
      });
    })
    .catch((err) => {
      console.error('Gagal menginisialisasi database SIMPAS:', err);
      process.exit(1);
    });
}

module.exports = app;
