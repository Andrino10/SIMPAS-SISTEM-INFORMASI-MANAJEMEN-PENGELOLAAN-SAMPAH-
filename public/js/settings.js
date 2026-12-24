(() => {
  const { initLayout, apiFetch, showToast } = window.SIMPAS;

  initLayout({
    activePage: 'settings',
    title: 'Pengaturan',
    subtitle: 'Kelola identitas unit pengelola dan backup database'
  });

  const form = document.getElementById('settings-form');
  const orgNameInput = document.getElementById('organization_name');
  const orgAddressInput = document.getElementById('organization_address');
  const managerNameInput = document.getElementById('manager_name');
  const btnSave = document.getElementById('btn-save-settings');
  const btnBackup = document.getElementById('btn-backup-db');

  async function loadSettings() {
    try {
      const { data, stats } = await apiFetch('/api/settings');
      orgNameInput.value = data.organization_name || '';
      orgAddressInput.value = data.organization_address || '';
      managerNameInput.value = data.manager_name || '';

      const isCloud = stats.db_mode === 'turso';
      document.getElementById('db-mode-subtitle').textContent = isCloud
        ? 'Terhubung ke database cloud Turso (libSQL)'
        : 'Penyimpanan lokal SQLite (database/simpas.db)';

      document.getElementById('db-stat-categories').textContent = (stats.categories || 0).toLocaleString('id-ID');
      document.getElementById('db-stat-types').textContent = (stats.waste_types || 0).toLocaleString('id-ID');
      document.getElementById('db-stat-records').textContent = (stats.waste_records || 0).toLocaleString('id-ID');

      const fourthLabel = document.getElementById('db-stat-fourth-label');
      const fourthVal = document.getElementById('db-stat-size');
      if (isCloud) {
        fourthLabel.textContent = 'Mode Database';
        fourthVal.textContent = 'Cloud';
      } else {
        fourthLabel.textContent = 'Ukuran Database';
        fourthVal.textContent = `${Number(stats.db_size_kb || 0).toLocaleString('id-ID')} KB`;
      }
    } catch (err) {
      showToast(err.message || 'Gagal memuat pengaturan.', 'error');
    }
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const organization_name = orgNameInput.value.trim();
    if (!organization_name) {
      showToast('Nama instansi / unit pengelola sampah wajib diisi.', 'warning');
      orgNameInput.focus();
      return;
    }

    try {
      btnSave.disabled = true;
      const result = await apiFetch('/api/settings', {
        method: 'PUT',
        body: JSON.stringify({
          organization_name,
          organization_address: orgAddressInput.value.trim(),
          manager_name: managerNameInput.value.trim()
        })
      });
      showToast(result.message || 'Pengaturan berhasil disimpan.', 'success');
    } catch (err) {
      showToast(err.message || 'Gagal menyimpan pengaturan.', 'error');
    } finally {
      btnSave.disabled = false;
    }
  });

  btnBackup.addEventListener('click', () => {
    window.location.href = '/api/settings/backup';
    showToast('Menyiapkan file backup JSON...', 'success');
  });

  loadSettings();
})();
