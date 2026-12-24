const categoryModel = require('../models/categoryModel');
const { parsePositiveInt, sanitizeText } = require('../utils/validators');

function isUniqueConstraintError(err) {
  if (!err) return false;
  const code = String(err.code || '');
  const message = String(err.message || '');
  return (
    code === 'SQLITE_CONSTRAINT_UNIQUE' ||
    code === 'SQLITE_CONSTRAINT' ||
    message.includes('UNIQUE constraint failed')
  );
}

// --- Kategori Sampah ---

exports.getCategories = async (req, res, next) => {
  try {
    const categories = await categoryModel.getAllCategories();
    res.json({ success: true, data: categories });
  } catch (err) {
    next(err);
  }
};

exports.createCategory = async (req, res, next) => {
  try {
    const category_name = sanitizeText(req.body.category_name);
    const description = sanitizeText(req.body.description);

    if (!category_name) {
      return res.status(400).json({ success: false, message: 'Nama kategori wajib diisi.' });
    }
    if (category_name.length > 60) {
      return res.status(400).json({ success: false, message: 'Nama kategori maksimal 60 karakter.' });
    }

    const created = await categoryModel.createCategory({ category_name, description });
    res.status(201).json({
      success: true,
      message: 'Kategori sampah berhasil ditambahkan.',
      data: created
    });
  } catch (err) {
    if (isUniqueConstraintError(err)) {
      return res.status(409).json({ success: false, message: 'Nama kategori sudah terdaftar.' });
    }
    next(err);
  }
};

exports.updateCategory = async (req, res, next) => {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      return res.status(400).json({ success: false, message: 'ID kategori tidak valid.' });
    }
    const existing = await categoryModel.getCategoryById(id);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Kategori tidak ditemukan.' });
    }

    const category_name = sanitizeText(req.body.category_name);
    const description = sanitizeText(req.body.description);

    if (!category_name) {
      return res.status(400).json({ success: false, message: 'Nama kategori wajib diisi.' });
    }

    const updated = await categoryModel.updateCategory(id, { category_name, description });
    res.json({
      success: true,
      message: 'Kategori sampah berhasil diperbarui.',
      data: updated
    });
  } catch (err) {
    if (isUniqueConstraintError(err)) {
      return res.status(409).json({ success: false, message: 'Nama kategori sudah digunakan.' });
    }
    next(err);
  }
};

exports.deleteCategory = async (req, res, next) => {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      return res.status(400).json({ success: false, message: 'ID kategori tidak valid.' });
    }
    const deleted = await categoryModel.deleteCategory(id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Kategori tidak ditemukan.' });
    }
    res.json({ success: true, message: 'Kategori sampah berhasil dihapus.' });
  } catch (err) {
    next(err);
  }
};

// --- Jenis Sampah ---

exports.getTypes = async (req, res, next) => {
  try {
    const categoryId = req.query.category_id ? parsePositiveInt(req.query.category_id) : null;
    if (req.query.category_id && !categoryId) {
      return res.status(400).json({ success: false, message: 'ID kategori tidak valid.' });
    }
    const types = await categoryModel.getAllTypes(categoryId);
    res.json({ success: true, data: types });
  } catch (err) {
    next(err);
  }
};

exports.createType = async (req, res, next) => {
  try {
    const category_id = parsePositiveInt(req.body.category_id);
    const type_name = sanitizeText(req.body.type_name);
    const description = sanitizeText(req.body.description);

    if (!category_id) {
      return res.status(400).json({ success: false, message: 'Kategori induk wajib dipilih.' });
    }
    if (!(await categoryModel.getCategoryById(category_id))) {
      return res.status(400).json({ success: false, message: 'Kategori induk tidak ditemukan.' });
    }
    if (!type_name) {
      return res.status(400).json({ success: false, message: 'Nama jenis sampah wajib diisi.' });
    }
    if (type_name.length > 80) {
      return res.status(400).json({ success: false, message: 'Nama jenis sampah maksimal 80 karakter.' });
    }

    const created = await categoryModel.createType({ category_id, type_name, description });
    res.status(201).json({
      success: true,
      message: 'Jenis sampah berhasil ditambahkan.',
      data: created
    });
  } catch (err) {
    if (isUniqueConstraintError(err)) {
      return res.status(409).json({
        success: false,
        message: 'Jenis sampah dengan nama tersebut sudah ada di kategori ini.'
      });
    }
    next(err);
  }
};

exports.updateType = async (req, res, next) => {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      return res.status(400).json({ success: false, message: 'ID jenis sampah tidak valid.' });
    }

    const existing = await categoryModel.getTypeById(id);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Jenis sampah tidak ditemukan.' });
    }

    const category_id = parsePositiveInt(req.body.category_id);
    const type_name = sanitizeText(req.body.type_name);
    const description = sanitizeText(req.body.description);

    if (!category_id || !(await categoryModel.getCategoryById(category_id))) {
      return res.status(400).json({ success: false, message: 'Kategori induk tidak valid.' });
    }
    if (!type_name) {
      return res.status(400).json({ success: false, message: 'Nama jenis sampah wajib diisi.' });
    }

    if (category_id !== existing.category_id) {
      const usedCount = await categoryModel.countRecordsByTypeId(id);
      if (usedCount > 0) {
        return res.status(409).json({
          success: false,
          message: `Kategori induk tidak bisa diubah karena jenis sampah ini sudah digunakan pada ${usedCount} data pencatatan.`
        });
      }
    }

    const updated = await categoryModel.updateType(id, { category_id, type_name, description });
    res.json({
      success: true,
      message: 'Jenis sampah berhasil diperbarui.',
      data: updated
    });
  } catch (err) {
    if (isUniqueConstraintError(err)) {
      return res.status(409).json({
        success: false,
        message: 'Jenis sampah dengan nama tersebut sudah ada di kategori ini.'
      });
    }
    next(err);
  }
};

exports.deleteType = async (req, res, next) => {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      return res.status(400).json({ success: false, message: 'ID jenis sampah tidak valid.' });
    }
    const deleted = await categoryModel.deleteType(id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Jenis sampah tidak ditemukan.' });
    }
    res.json({ success: true, message: 'Jenis sampah berhasil dihapus.' });
  } catch (err) {
    next(err);
  }
};
