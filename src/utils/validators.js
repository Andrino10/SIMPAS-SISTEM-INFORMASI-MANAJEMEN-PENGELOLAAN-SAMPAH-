/**
 * Helper validasi dan pemformatan angka/tanggal untuk backend SIMPAS.
 */

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Memastikan string tanggal valid dengan format YYYY-MM-DD.
 */
function isValidDateString(value) {
  if (typeof value !== 'string' || !DATE_REGEX.test(value)) {
    return false;
  }
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/**
 * Mengembalikan tanggal lokal hari ini dalam format YYYY-MM-DD.
 */
function getTodayDateString() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Membulatkan angka hingga maksimal 2 desimal untuk menghindari floating-point drift.
 */
function roundWeight(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.round((num + Number.EPSILON) * 100) / 100;
}

/**
 * Validasi input integer positif (misal untuk ID).
 */
function parsePositiveInt(value) {
  const num = Number(value);
  if (!Number.isInteger(num) || num <= 0) {
    return null;
  }
  return num;
}

/**
 * Membersihkan string input.
 */
function sanitizeText(value) {
  if (typeof value !== 'string') return '';
  return value.trim();
}

/**
 * Validasi payload data pencatatan sampah.
 * Mengembalikan { valid, errors, data }.
 */
function validateWasteRecordInput(body = {}) {
  const errors = [];

  const record_date = sanitizeText(body.record_date);
  const officer_name = sanitizeText(body.officer_name);
  const waste_source = sanitizeText(body.waste_source);
  const category_id = parsePositiveInt(body.category_id);
  const waste_type_id = parsePositiveInt(body.waste_type_id);
  const notes = sanitizeText(body.notes);

  if (!isValidDateString(record_date)) {
    errors.push('Tanggal pencatatan wajib diisi dengan format YYYY-MM-DD yang valid.');
  }

  if (!officer_name) {
    errors.push('Nama petugas wajib diisi.');
  } else if (officer_name.length > 100) {
    errors.push('Nama petugas maksimal 100 karakter.');
  }

  if (!waste_source) {
    errors.push('Lokasi atau sumber sampah wajib diisi.');
  } else if (waste_source.length > 150) {
    errors.push('Lokasi atau sumber sampah maksimal 150 karakter.');
  }

  if (!category_id) {
    errors.push('Kategori sampah wajib dipilih.');
  }

  if (!waste_type_id) {
    errors.push('Jenis sampah wajib dipilih.');
  }

  const rawWeight = body.weight_kg;
  const parsedWeight = Number(rawWeight);
  if (rawWeight === '' || rawWeight === null || rawWeight === undefined || !Number.isFinite(parsedWeight)) {
    errors.push('Berat sampah wajib diisi berupa angka.');
  } else if (parsedWeight <= 0) {
    errors.push('Berat sampah harus lebih besar dari 0 kg.');
  } else if (parsedWeight > 1000000) {
    errors.push('Berat sampah melebihi batas maksimum yang wajar (1.000.000 kg).');
  } else if (!/^\d+(\.\d{1,2})?$/.test(String(rawWeight).trim())) {
    errors.push('Berat sampah maksimal memiliki 2 angka di belakang koma.');
  }

  if (notes.length > 500) {
    errors.push('Keterangan tambahan maksimal 500 karakter.');
  }

  return {
    valid: errors.length === 0,
    errors,
    data: {
      record_date,
      officer_name,
      waste_source,
      category_id,
      waste_type_id,
      weight_kg: roundWeight(parsedWeight),
      notes: notes || null
    }
  };
}

module.exports = {
  isValidDateString,
  getTodayDateString,
  roundWeight,
  parsePositiveInt,
  sanitizeText,
  validateWasteRecordInput
};
