(() => {
  const {
    initLayout,
    apiFetch,
    showToast,
    confirmDialog,
    escapeHtml,
    getCategoryBadgeClass,
    refreshIcons
  } = window.SIMPAS;

  initLayout({
    activePage: 'categories',
    title: 'Kategori Sampah',
    subtitle: 'Kelola kategori induk dan daftar jenis sampah'
  });

  const categoriesListEl = document.getElementById('categories-list');
  const typesListEl = document.getElementById('types-list');
  const typeCategoryFilter = document.getElementById('type-category-filter');

  const categoryModal = document.getElementById('category-modal');
  const categoryForm = document.getElementById('category-form');
  const typeModal = document.getElementById('type-modal');
  const typeForm = document.getElementById('type-form');

  let categories = [];
  let types = [];

  async function loadAll() {
    try {
      const [catRes, typeRes] = await Promise.all([
        apiFetch('/api/categories'),
        apiFetch('/api/waste-types')
      ]);
      categories = catRes.data;
      types = typeRes.data;

      const selectedFilter = typeCategoryFilter.value;
      typeCategoryFilter.innerHTML =
        '<option value="">Semua Kategori</option>' +
        categories.map((c) => `<option value="${c.id}">${escapeHtml(c.category_name)}</option>`).join('');
      typeCategoryFilter.value = selectedFilter;

      document.getElementById('type-category-id').innerHTML = categories
        .map((c) => `<option value="${c.id}">${escapeHtml(c.category_name)}</option>`)
        .join('');

      renderCategories();
      renderTypes();
    } catch (err) {
      showToast(err.message || 'Gagal memuat kategori dan jenis sampah.', 'error');
    }
  }

  function renderCategories() {
    if (categories.length === 0) {
      categoriesListEl.innerHTML = `<div class="empty-state"><p>Belum ada kategori.</p></div>`;
      return;
    }

    const rows = categories
      .map(
        (cat) => `
          <tr>
            <td>
              <span class="badge ${getCategoryBadgeClass(cat.category_name)}">${escapeHtml(cat.category_name)}</span>
              ${cat.description ? `<div style="font-size:12px;color:var(--gray-500);margin-top:4px;">${escapeHtml(cat.description)}</div>` : ''}
            </td>
            <td class="text-center" style="white-space:nowrap;">${cat.type_count} jenis</td>
            <td class="text-center" style="white-space:nowrap;">
              <div class="table-actions">
                <button type="button" class="btn btn-icon btn-icon-edit" data-edit-cat="${cat.id}" title="Edit kategori">
                  <i data-lucide="pencil" style="width:14px;height:14px;"></i>
                </button>
                <button type="button" class="btn btn-icon btn-icon-delete" data-del-cat="${cat.id}" title="Hapus kategori">
                  <i data-lucide="trash-2" style="width:14px;height:14px;"></i>
                </button>
              </div>
            </td>
          </tr>
        `
      )
      .join('');

    categoriesListEl.innerHTML = `
      <table class="table">
        <thead>
          <tr>
            <th>Kategori</th>
            <th class="text-center">Jumlah Jenis</th>
            <th class="text-center">Aksi</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    `;
    refreshIcons();

    categoriesListEl.querySelectorAll('[data-edit-cat]').forEach((btn) => {
      btn.addEventListener('click', () => openCategoryModal(Number(btn.dataset.editCat)));
    });
    categoriesListEl.querySelectorAll('[data-del-cat]').forEach((btn) => {
      btn.addEventListener('click', () => deleteCategory(Number(btn.dataset.delCat)));
    });
  }

  function renderTypes() {
    const filterId = typeCategoryFilter.value;
    const filtered = filterId
      ? types.filter((t) => String(t.category_id) === String(filterId))
      : types;

    if (filtered.length === 0) {
      typesListEl.innerHTML = `
        <div class="empty-state">
          <i data-lucide="tag"></i>
          <h4>Belum ada jenis sampah</h4>
          <p>Klik tombol "Tambah Jenis" untuk menambahkan jenis sampah baru.</p>
        </div>
      `;
      refreshIcons();
      return;
    }

    const rows = filtered
      .map(
        (item, idx) => `
          <tr>
            <td>${idx + 1}</td>
            <td>
              <strong>${escapeHtml(item.type_name)}</strong>
              ${item.description ? `<div style="font-size:12px;color:var(--gray-500);">${escapeHtml(item.description)}</div>` : ''}
            </td>
            <td><span class="badge ${getCategoryBadgeClass(item.category_name)}">${escapeHtml(item.category_name)}</span></td>
            <td class="text-center">${item.record_count}</td>
            <td class="text-center" style="white-space:nowrap;">
              <div class="table-actions">
                <button type="button" class="btn btn-icon btn-icon-edit" data-edit-type="${item.id}" title="Edit jenis sampah">
                  <i data-lucide="pencil" style="width:14px;height:14px;"></i>
                </button>
                <button type="button" class="btn btn-icon btn-icon-delete" data-del-type="${item.id}" title="Hapus jenis sampah">
                  <i data-lucide="trash-2" style="width:14px;height:14px;"></i>
                </button>
              </div>
            </td>
          </tr>
        `
      )
      .join('');

    typesListEl.innerHTML = `
      <table class="table">
        <thead>
          <tr>
            <th>No</th>
            <th>Jenis Sampah</th>
            <th>Kategori Induk</th>
            <th class="text-center">Dipakai</th>
            <th class="text-center">Aksi</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    `;
    refreshIcons();

    typesListEl.querySelectorAll('[data-edit-type]').forEach((btn) => {
      btn.addEventListener('click', () => openTypeModal(Number(btn.dataset.editType)));
    });
    typesListEl.querySelectorAll('[data-del-type]').forEach((btn) => {
      btn.addEventListener('click', () => deleteType(Number(btn.dataset.delType)));
    });
  }

  // Modal helpers
  function openCategoryModal(id = null) {
    categoryForm.reset();
    document.getElementById('cat-id').value = id || '';
    if (id) {
      const cat = categories.find((c) => c.id === id);
      if (!cat) return;
      document.getElementById('category-modal-title').textContent = 'Edit Kategori';
      document.getElementById('cat-name').value = cat.category_name;
      document.getElementById('cat-desc').value = cat.description || '';
    } else {
      document.getElementById('category-modal-title').textContent = 'Tambah Kategori';
    }
    categoryModal.classList.add('open');
  }

  function openTypeModal(id = null) {
    typeForm.reset();
    document.getElementById('type-id').value = id || '';
    if (id) {
      const item = types.find((t) => t.id === id);
      if (!item) return;
      document.getElementById('type-modal-title').textContent = 'Edit Jenis Sampah';
      document.getElementById('type-category-id').value = item.category_id;
      document.getElementById('type-name').value = item.type_name;
      document.getElementById('type-desc').value = item.description || '';
    } else {
      document.getElementById('type-modal-title').textContent = 'Tambah Jenis Sampah';
      if (typeCategoryFilter.value) {
        document.getElementById('type-category-id').value = typeCategoryFilter.value;
      }
    }
    typeModal.classList.add('open');
  }

  async function deleteCategory(id) {
    const cat = categories.find((c) => c.id === id);
    const confirmed = await confirmDialog({
      title: 'Hapus Kategori',
      message: `Hapus kategori "${cat ? cat.category_name : ''}"? Kategori yang masih memiliki jenis sampah atau data pencatatan tidak dapat dihapus.`,
      confirmText: 'Hapus'
    });
    if (!confirmed) return;

    try {
      const res = await apiFetch(`/api/categories/${id}`, { method: 'DELETE' });
      showToast(res.message || 'Kategori berhasil dihapus.');
      await loadAll();
    } catch (err) {
      showToast(err.message || 'Gagal menghapus kategori.', 'error');
    }
  }

  async function deleteType(id) {
    const item = types.find((t) => t.id === id);
    const confirmed = await confirmDialog({
      title: 'Hapus Jenis Sampah',
      message: `Hapus jenis sampah "${item ? item.type_name : ''}"? Jenis sampah yang sudah digunakan pada data pencatatan tidak dapat dihapus.`,
      confirmText: 'Hapus'
    });
    if (!confirmed) return;

    try {
      const res = await apiFetch(`/api/waste-types/${id}`, { method: 'DELETE' });
      showToast(res.message || 'Jenis sampah berhasil dihapus.');
      await loadAll();
    } catch (err) {
      showToast(err.message || 'Gagal menghapus jenis sampah.', 'error');
    }
  }

  // Events
  document.getElementById('btn-add-category').addEventListener('click', () => openCategoryModal());
  document.getElementById('btn-add-type').addEventListener('click', () => openTypeModal());
  typeCategoryFilter.addEventListener('change', renderTypes);

  document.querySelectorAll('[data-close]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.getElementById(btn.dataset.close).classList.remove('open');
    });
  });

  [categoryModal, typeModal].forEach((modal) => {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.classList.remove('open');
    });
  });

  categoryForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('cat-id').value;
    const payload = {
      category_name: document.getElementById('cat-name').value.trim(),
      description: document.getElementById('cat-desc').value.trim()
    };
    try {
      const res = await apiFetch(id ? `/api/categories/${id}` : '/api/categories', {
        method: id ? 'PUT' : 'POST',
        body: JSON.stringify(payload)
      });
      showToast(res.message);
      categoryModal.classList.remove('open');
      await loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  typeForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('type-id').value;
    const payload = {
      category_id: Number(document.getElementById('type-category-id').value),
      type_name: document.getElementById('type-name').value.trim(),
      description: document.getElementById('type-desc').value.trim()
    };
    try {
      const res = await apiFetch(id ? `/api/waste-types/${id}` : '/api/waste-types', {
        method: id ? 'PUT' : 'POST',
        body: JSON.stringify(payload)
      });
      showToast(res.message);
      typeModal.classList.remove('open');
      await loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  loadAll();
})();
