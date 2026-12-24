const wasteModel = require('../models/wasteModel');
const categoryModel = require('../models/categoryModel');
const {
  validateWasteRecordInput,
  parsePositiveInt,
  isValidDateString,
  sanitizeText
} = require('../utils/validators');

exports.getRecords = async (req, res, next) => {
  try {
    const filters = {
      search: sanitizeText(req.query.search),
      start_date: isValidDateString(req.query.start_date) ? req.query.start_date : null,
      end_date: isValidDateString(req.query.end_date) ? req.query.end_date : null,
      category_id: parsePositiveInt(req.query.category_id),
      waste_type_id: parsePositiveInt(req.query.waste_type_id),
      sort: req.query.sort === 'oldest' ? 'oldest' : 'newest'
    };

    const result = await wasteModel.getAll(filters);
    res.json({
      success: true,
      data: result.rows,
      summary: {
        total_records: result.total_records,
        total_weight: result.total_weight
      }
    });
  } catch (err) {
    next(err);
  }
};

exports.getRecordById = async (req, res, next) => {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      return res.status(400).json({ success: false, message: 'ID data tidak valid.' });
    }
    const record = await wasteModel.getById(id);
    if (!record) {
      return res.status(404).json({ success: false, message: 'Data sampah tidak ditemukan.' });
    }
    res.json({ success: true, data: record });
  } catch (err) {
    next(err);
  }
};

exports.createRecord = async (req, res, next) => {
  try {
    const validation = validateWasteRecordInput(req.body);
    if (!validation.valid) {
      return res.status(400).json({
        success: false,
        message: validation.errors[0],
        errors: validation.errors
      });
    }

    const { category_id, waste_type_id } = validation.data;
    const category = await categoryModel.getCategoryById(category_id);
    if (!category) {
      return res.status(400).json({
        success: false,
        message: 'Kategori sampah tidak ditemukan.'
      });
    }

    const wasteType = await categoryModel.getTypeById(waste_type_id);
    if (!wasteType) {
      return res.status(400).json({
        success: false,
        message: 'Jenis sampah tidak ditemukan.'
      });
    }

    if (wasteType.category_id !== category_id) {
      return res.status(400).json({
        success: false,
        message: 'Jenis sampah tidak sesuai dengan kategori induk yang dipilih.'
      });
    }

    const created = await wasteModel.create(validation.data);
    res.status(201).json({
      success: true,
      message: 'Data sampah berhasil disimpan.',
      data: created
    });
  } catch (err) {
    next(err);
  }
};

exports.updateRecord = async (req, res, next) => {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      return res.status(400).json({ success: false, message: 'ID data tidak valid.' });
    }

    const existing = await wasteModel.getById(id);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Data sampah tidak ditemukan.' });
    }

    const validation = validateWasteRecordInput(req.body);
    if (!validation.valid) {
      return res.status(400).json({
        success: false,
        message: validation.errors[0],
        errors: validation.errors
      });
    }

    const { category_id, waste_type_id } = validation.data;
    const wasteType = await categoryModel.getTypeById(waste_type_id);
    if (!wasteType || wasteType.category_id !== category_id) {
      return res.status(400).json({
        success: false,
        message: 'Jenis sampah tidak valid atau tidak sesuai dengan kategori induknya.'
      });
    }

    const updated = await wasteModel.update(id, validation.data);
    res.json({
      success: true,
      message: 'Data sampah berhasil diperbarui.',
      data: updated
    });
  } catch (err) {
    next(err);
  }
};

exports.deleteRecord = async (req, res, next) => {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      return res.status(400).json({ success: false, message: 'ID data tidak valid.' });
    }

    const deleted = await wasteModel.delete(id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Data sampah tidak ditemukan.' });
    }

    res.json({
      success: true,
      message: 'Data sampah berhasil dihapus.'
    });
  } catch (err) {
    next(err);
  }
};
