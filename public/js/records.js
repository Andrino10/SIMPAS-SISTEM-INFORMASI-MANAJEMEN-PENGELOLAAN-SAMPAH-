(() => {
  const {
    initLayout,
    apiFetch,
    showToast,
    confirmDialog,
    escapeHtml,
    formatWeight,
    formatDateIndo,
    getCategoryBadgeClass,
    refreshIcons
  } = window.SIMPAS;

  initLayout({
    activePage: 'records',
    title: 'Data Sampah',
    subtitle: 'Kelola, cari, filter, ubah, dan hapus seluruh riwayat pencatatan'
  });

  const searchInput = document.getElementById('filter-search');
  const startInput = document.getElementById('filter-start');
  const endInput = document.getElementById('filter-end');
  const categoryFilter = document.getElementById('filter-category');
  const typeFilter = document.getElementById('filter-type');
  const sortSelect = document.getElementById('filter-sort');
  const applyBtn = document.getElementById('btn-apply-filter');
  const resetBtn = document.getElementById('btn-reset-filter');

  const summaryCountEl = document.getElementById('summary-count');
  const summaryWeightEl = document.getElementById('summary-weight');
  const tableContainer = document.getElementById('records-table-container');

  // Edit modal refs
  const editModal = document.getElementById('edit-modal');
  const editForm = document.getElementById('edit-form');
  const editId = document.getElementById('edit-id');
  const editDate = document.getElementById('edit-date');
  const editOfficer = document.getElementById('edit-officer');
  const editSource = document.getElementById('edit-source');
  const editCategory = document.getElementById('edit-category');
  const editType = document.getElementById('edit-type');
  const editWeight = document.getElementById('edit-weight');
  const editNotes = document.getElementById('edit-notes');
  const saveEditBtn = document.getElementById('btn-save-edit');

  let categories = [];
  let allTypes = [];
  let currentRows = [];

  async function init() {
    try {
      const [catRes, typeRes] = await Promise.all([
        apiFetch('/api/categories'),
        apiFetch('/api/waste-types')
      ]);
      categories = catRes.data;
      allTypes = typeRes.data;

      categoryFilter.innerHTML =
        '<option value="">Semua Kategori</option>' +
        categories.map((c) => `<option value="${c.id}">${escapeHtml(c.category_name)}</option>`).join('');

      editCategory.innerHTML =
        categories.map((c) => `<option value="${c.id}">${escapeHtml(c.category_name)}</option>`).join('');

      populateFilterTypes('');
      await loadRecords();
    } catch (err) {
      showToast(err.message || 'Gagal memuat halaman data sampah.', 'error');
    }
  }

  function populateFilterTypes(categoryId) {
    const list = categoryId
      ? allTypes.filter((t) => String(t.category_id) === String(categoryId))
      : allTypes;
    typeFilter.innerHTML =
      '<option value="">Semua Jenis</option>' +
      list.map((t) => `<option value="${t.id}">${escapeHtml(t.type_name)}</option>`).join('');
  }

  function populateEditTypes(categoryId, selectedTypeId = null) {
    const list = allTypes.filter((t) => String(t.category_id) === String(categoryId));
    editType.innerHTML = list
      .map((t) => {
        const selected = String(t.id) === String(selectedTypeId) ? 'selected' : '';
        return `<option value="${t.id}" ${selected}>${escapeHtml(t.type_name)}</option>`;
      })
      .join('');
  }

  async function loadRecords() {
    const params = new URLSearchParams();
    if (searchInput.value.trim()) params.set('search', searchInput.value.trim());
    if (startInput.value) params.set('start_date', startInput.value);
    if (endInput.value) params.set('end_date', endInput.value);
    if (categoryFilter.value) params.set('category_id', categoryFilter.value);
    if (typeFilter.value) params.set('waste_type_id', typeFilter.value);
    params.set('sort', sortSelect.value);

    try {
      const res = await apiFetch(`/api/waste-records?${params.toString()}`);
      currentRows = res.data;
      summaryCountEl.textContent = res.summary.total_records.toLocaleString('id-ID');
      summaryWeightEl.textContent = formatWeight(res.summary.total_weight);
      renderTable(currentRows);
    } catch (err) {
      showToast(err.message || 'Gagal mengambil data sampah.', 'error');
    }
  }

  function renderTable(rows) {
    if (!rows || rows.length === 0) {
      tableContainer.innerHTML = `
        <div class="empty-state">
          <i data-lucide="search-x"></i>
          <h4>Tidak ada data sampah ditemukan</h4>
          <p>Belum ada pencatatan yang sesuai dengan filter, atau database masih kosong.</p>
          <a href="/input" class="btn btn-primary btn-sm">
            <i data-lucide="plus"></i>
            <span>Input Data Baru</span>
          </a>
        </div>
      `;
      refreshIcons();
      return;
    }

    const html = rows
      .map((row, idx) => `
        <tr>
          <td>${idx + 1}</td>
          <td style="white-space:nowrap;">${escapeHtml(formatDateIndo(row.record_date))}</td>
          <td>${escapeHtml(row.officer_name)}</td>
          <td>${escapeHtml(row.waste_source)}</td>
          <td><span class="badge ${getCategoryBadgeClass(row.category_name)}">${escapeHtml(row.category_name)}</span></td>
          <td>${escapeHtml(row.type_name)}</td>
          <td class="text-right" style="font-weight:700;white-space:nowrap;">${escapeHtml(formatWeight(row.weight_kg))}</td>
          <td>${escapeHtml(row.notes || '-')}</td>
          <td class="text-center" style="white-space:nowrap;">
            <div class="table-actions">
              <button type="button" class="btn btn-icon btn-icon-edit" data-edit="${row.id}" title="Edit data">
                <i data-lucide="pencil" style="width:15px;height:15px;"></i>
              </button>
              <button type="button" class="btn btn-icon btn-icon-delete" data-delete="${row.id}" title="Hapus data">
                <i data-lucide="trash-2" style="width:15px;height:15px;"></i>
              </button>
            </div>
          </td>
        </tr>
      `)
      .join('');

    tableContainer.innerHTML = `
      <table class="table">
        <thead>
          <tr>
            <th>No</th>
            <th>Tanggal</th>
            <th>Nama Petugas</th>
            <th>Lokasi</th>
            <th>Kategori</th>
            <th>Jenis Sampah</th>
            <th class="text-right">Berat (kg)</th>
            <th>Keterangan</th>
            <th class="text-center">Aksi</th>
          </tr>
        </thead>
        <tbody>${html}</tbody>
      </table>
    `;
    refreshIcons();

    tableContainer.querySelectorAll('[data-edit]').forEach((btn) => {
      btn.addEventListener('click', () => openEditModal(Number(btn.dataset.edit)));
    });
    tableContainer.querySelectorAll('[data-delete]').forEach((btn) => {
      btn.addEventListener('click', () => handleDelete(Number(btn.dataset.delete)));
    });
  }

  function openEditModal(id) {
    const row = currentRows.find((r) => r.id === id);
    if (!row) return;

    editId.value = row.id;
    editDate.value = row.record_date;
    editOfficer.value = row.officer_name;
    editSource.value = row.waste_source;
    editCategory.value = row.category_id;
    populateEditTypes(row.category_id, row.waste_type_id);
    editWeight.value = row.weight_kg;
    editNotes.value = row.notes || '';
    editModal.classList.add('open');
  }

  function closeEditModal() {
    editModal.classList.remove('open');
  }

  async function handleDelete(id) {
    const row = currentRows.find((r) => r.id === id);
    const confirmed = await confirmDialog({
      title: 'Hapus Data Sampah',
      message: `Hapus pencatatan "${row ? `${row.type_name} (${formatWeight(row.weight_kg)})` : `#${id}`}"? Tindakan ini tidak dapat dibatalkan.`,
      confirmText: 'Ya, Hapus'
    });
    if (!confirmed) return;

    try {
      const res = await apiFetch(`/api/waste-records/${id}`, { method: 'DELETE' });
      showToast(res.message || 'Data sampah berhasil dihapus.');
      await loadRecords();
    } catch (err) {
      showToast(err.message || 'Gagal menghapus data sampah.', 'error');
    }
  }

  // Event listeners
  categoryFilter.addEventListener('change', () => {
    populateFilterTypes(categoryFilter.value);
    loadRecords();
  });
  typeFilter.addEventListener('change', loadRecords);
  sortSelect.addEventListener('change', loadRecords);
  applyBtn.addEventListener('click', loadRecords);

  searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') loadRecords();
  });

  resetBtn.addEventListener('click', () => {
    searchInput.value = '';
    startInput.value = '';
    endInput.value = '';
    categoryFilter.value = '';
    populateFilterTypes('');
    sortSelect.value = 'newest';
    loadRecords();
  });

  editCategory.addEventListener('change', () => {
    populateEditTypes(editCategory.value);
  });

  document.getElementById('close-edit-modal').addEventListener('click', closeEditModal);
  document.getElementById('cancel-edit-modal').addEventListener('click', closeEditModal);
  editModal.addEventListener('click', (e) => {
    if (e.target === editModal) closeEditModal();
  });

  editForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = Number(editId.value);
    const rawWeight = editWeight.value.trim();

    if (!editDate.value || !editOfficer.value.trim() || !editSource.value.trim()) {
      showToast('Tanggal, nama petugas, dan lokasi wajib diisi.', 'error');
      return;
    }
    if (!rawWeight || Number(rawWeight) <= 0 || !/^\d+(\.\d{1,2})?$/.test(rawWeight)) {
      showToast('Berat sampah harus angka positif maksimal 2 desimal.', 'error');
      return;
    }

    saveEditBtn.disabled = true;
    try {
      const res = await apiFetch(`/api/waste-records/${id}`, {
        method: 'PUT',
        body: JSON.stringify({
          record_date: editDate.value,
          officer_name: editOfficer.value.trim(),
          waste_source: editSource.value.trim(),
          category_id: Number(editCategory.value),
          waste_type_id: Number(editType.value),
          weight_kg: rawWeight,
          notes: editNotes.value.trim()
        })
      });
      showToast(res.message || 'Data sampah berhasil diperbarui.');
      closeEditModal();
      await loadRecords();
    } catch (err) {
      showToast(err.message || 'Gagal memperbarui data.', 'error');
    } finally {
      saveEditBtn.disabled = false;
    }
  });

  init();
})();
