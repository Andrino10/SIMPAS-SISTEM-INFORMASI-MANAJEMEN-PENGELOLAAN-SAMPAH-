/**
 * SIMPAS Common Frontend Utilities
 * Menyediakan layout sidebar/navbar bersama, toast, modal konfirmasi, formatter, dan helper API.
 */

const NAV_ITEMS = [
  { key: 'dashboard', label: 'Dashboard', href: '/', icon: 'layout-dashboard' },
  { key: 'input', label: 'Input Data Sampah', href: '/input', icon: 'plus-circle' },
  { key: 'records', label: 'Data Sampah', href: '/records', icon: 'table-2' },
  { key: 'categories', label: 'Kategori Sampah', href: '/categories', icon: 'tags' },
  { key: 'reports', label: 'Laporan', href: '/reports', icon: 'file-bar-chart-2' },
  { key: 'settings', label: 'Pengaturan', href: '/settings', icon: 'settings' }
];

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const LONG_MONTHS = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getTodayDateString() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatWeight(value, includeUnit = true) {
  const num = Number(value || 0);
  const formatted = num.toLocaleString('id-ID', {
    minimumFractionDigits: num % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2
  });
  return includeUnit ? `${formatted} kg` : formatted;
}

function formatWeightFixed(value) {
  return Number(value || 0).toLocaleString('id-ID', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

function formatDateIndo(dateStr) {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr || '-';
  const [y, m, d] = dateStr.split('-').map(Number);
  return `${d} ${SHORT_MONTHS[m - 1]} ${y}`;
}

function formatLongDateToday() {
  const now = new Date();
  return `${now.getDate()} ${LONG_MONTHS[now.getMonth()]} ${now.getFullYear()}`;
}

function getCategoryBadgeClass(categoryName) {
  const name = String(categoryName || '').toLowerCase();
  if (name === 'organik') return 'badge-organik';
  if (name === 'anorganik') return 'badge-anorganik';
  if (name === 'residu') return 'badge-residu';
  if (name === 'b3') return 'badge-b3';
  return 'badge-default';
}

function getCategoryColor(categoryName, fallbackIndex = 0) {
  const name = String(categoryName || '').toLowerCase();
  if (name === 'organik') return '#16a34a';
  if (name === 'anorganik') return '#2563eb';
  if (name === 'residu') return '#64748b';
  if (name === 'b3') return '#dc2626';
  const palette = ['#0ea5e9', '#14b8a6', '#8b5cf6', '#f59e0b', '#ec4899'];
  return palette[fallbackIndex % palette.length];
}

function refreshIcons() {
  if (window.lucide && typeof window.lucide.createIcons === 'function') {
    window.lucide.createIcons();
  }
}

/**
 * Helper fetch JSON yang seragam dan mudah dibaca error-nya.
 */
async function apiFetch(url, options = {}) {
  const config = {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options
  };
  const response = await fetch(url, config);
  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = { success: false, message: 'Respons server tidak valid.' };
  }
  if (!response.ok || payload.success === false) {
    const err = new Error(payload.message || 'Permintaan gagal diproses.');
    err.status = response.status;
    err.payload = payload;
    throw err;
  }
  return payload;
}

/**
 * Menampilkan notifikasi toast di sudut kanan atas.
 */
function showToast(message, type = 'success') {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    container.className = 'toast-container';
    document.body.appendChild(container);
  }

  const iconName =
    type === 'error' ? 'alert-circle' : type === 'warning' ? 'alert-triangle' : 'check-circle-2';
  const iconColor =
    type === 'error' ? '#dc2626' : type === 'warning' ? '#d97706' : '#16a34a';

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `
    <i data-lucide="${iconName}" style="width:18px;height:18px;color:${iconColor};flex-shrink:0;margin-top:1px;"></i>
    <span>${escapeHtml(message)}</span>
  `;
  container.appendChild(toast);
  refreshIcons();

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transition = 'opacity 0.2s ease';
    setTimeout(() => toast.remove(), 220);
  }, 3400);
}

/**
 * Dialog konfirmasi berbasis Promise sebelum menghapus data.
 */
function confirmDialog({ title = 'Konfirmasi Hapus', message = 'Apakah Anda yakin ingin menghapus data ini?', confirmText = 'Hapus' }) {
  return new Promise((resolve) => {
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop open';
    backdrop.innerHTML = `
      <div class="modal modal-sm" role="dialog" aria-modal="true">
        <div class="modal-header">
          <h3 class="modal-title">${escapeHtml(title)}</h3>
          <button type="button" class="modal-close" data-action="cancel" aria-label="Tutup">
            <i data-lucide="x" style="width:18px;height:18px;"></i>
          </button>
        </div>
        <div class="modal-body">
          <p style="margin:0;color:var(--gray-700);">${escapeHtml(message)}</p>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-secondary" data-action="cancel">Batal</button>
          <button type="button" class="btn btn-danger" data-action="confirm">
            <i data-lucide="trash-2"></i>
            <span>${escapeHtml(confirmText)}</span>
          </button>
        </div>
      </div>
    `;
    document.body.appendChild(backdrop);
    refreshIcons();

    const cleanup = (result) => {
      backdrop.remove();
      resolve(result);
    };

    backdrop.querySelectorAll('[data-action="cancel"]').forEach((btn) => {
      btn.addEventListener('click', () => cleanup(false));
    });
    backdrop.querySelector('[data-action="confirm"]').addEventListener('click', () => cleanup(true));
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) cleanup(false);
    });
  });
}

/**
 * Menginisialisasi layout sidebar + navbar di sekitar <main id="page-content">.
 */
function initLayout({ activePage, title, subtitle }) {
  const pageContent = document.getElementById('page-content');
  if (!pageContent) return;

  const shell = document.createElement('div');
  shell.className = 'app-shell';

  const navLinksHtml = NAV_ITEMS.map((item) => {
    const isActive = item.key === activePage ? 'active' : '';
    return `
      <a href="${item.href}" class="nav-link ${isActive}">
        <i data-lucide="${item.icon}"></i>
        <span>${escapeHtml(item.label)}</span>
      </a>
    `;
  }).join('');

  shell.innerHTML = `
    <aside class="sidebar" id="app-sidebar">
      <div class="sidebar-brand">
        <img src="/assets/logo.svg" alt="Logo SIMPAS">
        <div>
          <div class="brand-title">SIMPAS</div>
          <div class="brand-subtitle">Manajemen Sampah</div>
        </div>
      </div>
      <nav class="sidebar-nav" aria-label="Navigasi Utama">
        <div class="nav-section-label">Menu Utama</div>
        ${navLinksHtml}
      </nav>
      <div class="sidebar-footer">
        <strong>SIMPAS v1.0</strong>
        <span>Pencatatan lokal &amp; laporan akurat</span>
      </div>
    </aside>
    <div class="sidebar-overlay" id="sidebar-overlay"></div>
    <div class="main-area">
      <header class="navbar">
        <div class="navbar-left">
          <button type="button" class="menu-toggle" id="menu-toggle" aria-label="Buka Menu">
            <i data-lucide="menu" style="width:20px;height:20px;"></i>
          </button>
          <div style="min-width:0;">
            <h1 class="page-heading">${escapeHtml(title)}</h1>
            ${subtitle ? `<p class="page-subtitle">${escapeHtml(subtitle)}</p>` : ''}
          </div>
        </div>
        <div class="navbar-right">
          <div class="date-pill">
            <i data-lucide="calendar"></i>
            <span>${escapeHtml(formatLongDateToday())}</span>
          </div>
          ${activePage !== 'input' ? `
            <a href="/input" class="btn btn-primary btn-sm">
              <i data-lucide="plus"></i>
              <span>Input Data</span>
            </a>
          ` : ''}
        </div>
      </header>
      <main class="content" id="main-slot"></main>
    </div>
  `;

  document.body.prepend(shell);
  document.getElementById('main-slot').appendChild(pageContent);
  pageContent.classList.remove('hidden');

  const sidebar = document.getElementById('app-sidebar');
  const overlay = document.getElementById('sidebar-overlay');
  const toggleBtn = document.getElementById('menu-toggle');

  const closeSidebar = () => {
    sidebar.classList.remove('open');
    overlay.classList.remove('open');
  };

  toggleBtn.addEventListener('click', () => {
    sidebar.classList.toggle('open');
    overlay.classList.toggle('open');
  });
  overlay.addEventListener('click', closeSidebar);

  refreshIcons();
}

window.SIMPAS = {
  escapeHtml,
  getTodayDateString,
  formatWeight,
  formatWeightFixed,
  formatDateIndo,
  getCategoryBadgeClass,
  getCategoryColor,
  refreshIcons,
  apiFetch,
  showToast,
  confirmDialog,
  initLayout,
  LONG_MONTHS
};
