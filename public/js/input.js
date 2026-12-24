(() => {
  const {
    initLayout,
    apiFetch,
    showToast,
    getTodayDateString,
    escapeHtml
  } = window.SIMPAS;

  initLayout({
    activePage: 'input',
    title: 'Input Data Sampah',
    subtitle: 'Tambahkan pencatatan penimbangan sampah baru ke database'
  });

  const form = document.getElementById('waste-form');
  const dateInput = document.getElementById('record_date');
  const officerInput = document.getElementById('officer_name');
  const sourceInput = document.getElementById('waste_source');
  const categorySelect = document.getElementById('category_id');
  const typeSelect = document.getElementById('waste_type_id');
  const weightInput = document.getElementById('weight_kg');
  const notesInput = document.getElementById('notes');
  const saveBtn = document.getElementById('btn-save');
  const resetBtn = document.getElementById('btn-reset');

  let allTypes = [];

  async function initForm() {
    dateInput.value = getTodayDateString();
    try {
      const [catRes, typeRes] = await Promise.all([
        apiFetch('/api/categories'),
        apiFetch('/api/waste-types')
      ]);

      allTypes = typeRes.data;
      categorySelect.innerHTML =
        '<option value="">-- Pilih Kategori --</option>' +
        catRes.data
          .map((c) => `<option value="${c.id}">${escapeHtml(c.category_name)}</option>`)
          .join('');
    } catch (err) {
      showToast(err.message || 'Gagal memuat daftar kategori sampah.', 'error');
    }
  }

  function populateTypeOptions(categoryId) {
    if (!categoryId) {
      typeSelect.disabled = true;
      typeSelect.innerHTML = '<option value="">-- Pilih Kategori Terlebih Dahulu --</option>';
      return;
    }

    const filtered = allTypes.filter((t) => String(t.category_id) === String(categoryId));
    if (filtered.length === 0) {
      typeSelect.disabled = true;
      typeSelect.innerHTML = '<option value="">-- Belum ada jenis di kategori ini --</option>';
      return;
    }

    typeSelect.disabled = false;
    typeSelect.innerHTML =
      '<option value="">-- Pilih Jenis Sampah --</option>' +
      filtered
        .map((t) => `<option value="${t.id}">${escapeHtml(t.type_name)}</option>`)
        .join('');
  }

  categorySelect.addEventListener('change', () => {
    populateTypeOptions(categorySelect.value);
  });

  function resetForm(keepOfficerAndDate = false) {
    const savedDate = dateInput.value || getTodayDateString();
    const savedOfficer = officerInput.value;
    form.reset();
    dateInput.value = keepOfficerAndDate ? savedDate : getTodayDateString();
    if (keepOfficerAndDate) {
      officerInput.value = savedOfficer;
    }
    populateTypeOptions('');
  }

  resetBtn.addEventListener('click', () => {
    resetForm(false);
    showToast('Formulir telah direset.', 'warning');
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const rawWeight = weightInput.value.trim();
    const weightNum = Number(rawWeight);

    // Validasi sisi klien
    if (!dateInput.value) {
      showToast('Tanggal pencatatan wajib diisi.', 'error');
      dateInput.focus();
      return;
    }
    if (!officerInput.value.trim()) {
      showToast('Nama petugas wajib diisi.', 'error');
      officerInput.focus();
      return;
    }
    if (!sourceInput.value.trim()) {
      showToast('Lokasi atau sumber sampah wajib diisi.', 'error');
      sourceInput.focus();
      return;
    }
    if (!categorySelect.value) {
      showToast('Kategori sampah wajib dipilih.', 'error');
      categorySelect.focus();
      return;
    }
    if (!typeSelect.value) {
      showToast('Jenis sampah wajib dipilih.', 'error');
      typeSelect.focus();
      return;
    }
    if (!rawWeight || !Number.isFinite(weightNum) || weightNum <= 0) {
      showToast('Berat sampah harus berupa angka positif lebih dari 0 kg.', 'error');
      weightInput.focus();
      return;
    }
    if (!/^\d+(\.\d{1,2})?$/.test(rawWeight)) {
      showToast('Berat sampah maksimal 2 angka di belakang koma.', 'error');
      weightInput.focus();
      return;
    }

    const payload = {
      record_date: dateInput.value,
      officer_name: officerInput.value.trim(),
      waste_source: sourceInput.value.trim(),
      category_id: Number(categorySelect.value),
      waste_type_id: Number(typeSelect.value),
      weight_kg: rawWeight,
      notes: notesInput.value.trim()
    };

    saveBtn.disabled = true;
    try {
      const res = await apiFetch('/api/waste-records', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      showToast(res.message || 'Data sampah berhasil disimpan.');
      // Pertahankan tanggal & nama petugas untuk mempercepat input beruntun
      resetForm(true);
      sourceInput.focus();
    } catch (err) {
      showToast(err.message || 'Gagal menyimpan data sampah.', 'error');
    } finally {
      saveBtn.disabled = false;
    }
  });

  initForm();
})();
