const fs = require('fs');
const { queryAll, queryGet, DB_PATH, isCloudDb, getDbMode } = require('../config/database');
const settingModel = require('../models/settingModel');
const { getTodayDateString } = require('../utils/validators');

exports.getSettings = async (req, res, next) => {
  try {
    const [settings, catRow, typeRow, recRow] = await Promise.all([
      settingModel.getAll(),
      queryGet('SELECT COUNT(*) AS count FROM waste_categories'),
      queryGet('SELECT COUNT(*) AS count FROM waste_types'),
      queryGet('SELECT COUNT(*) AS count FROM waste_records')
    ]);

    const stats = {
      db_mode: getDbMode(),
      categories: Number(catRow?.count || 0),
      waste_types: Number(typeRow?.count || 0),
      waste_records: Number(recRow?.count || 0),
      db_size_kb: !isCloudDb && fs.existsSync(DB_PATH)
        ? Math.round((fs.statSync(DB_PATH).size / 1024) * 100) / 100
        : null
    };
    res.json({ success: true, data: settings, stats });
  } catch (err) {
    next(err);
  }
};

exports.updateSettings = async (req, res, next) => {
  try {
    const { organization_name, organization_address, manager_name } = req.body;
    if (!organization_name || !String(organization_name).trim()) {
      return res.status(400).json({
        success: false,
        message: 'Nama instansi / unit pengelola sampah wajib diisi.'
      });
    }

    const updated = await settingModel.updateMany({
      organization_name,
      organization_address: organization_address || '',
      manager_name: manager_name || '',
      weight_unit: 'kg'
    });

    res.json({
      success: true,
      message: 'Pengaturan berhasil disimpan.',
      data: updated
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Backup database dalam format JSON agar berjalan baik di lingkungan serverless (Vercel)
 * maupun di lokal tanpa bergantung pada file sementara di disk.
 */
exports.backupDatabase = async (req, res, next) => {
  try {
    const [waste_categories, waste_types, waste_records, settings] = await Promise.all([
      queryAll('SELECT * FROM waste_categories ORDER BY id ASC'),
      queryAll('SELECT * FROM waste_types ORDER BY id ASC'),
      queryAll('SELECT * FROM waste_records ORDER BY id ASC'),
      queryAll('SELECT * FROM settings ORDER BY setting_key ASC')
    ]);

    const payload = {
      app: 'SIMPAS',
      version: '1.0.0',
      exported_at: new Date().toISOString(),
      db_mode: getDbMode(),
      tables: {
        waste_categories,
        waste_types,
        waste_records,
        settings
      }
    };

    const filename = `simpas-backup-${getTodayDateString()}.json`;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(JSON.stringify(payload, null, 2));
  } catch (err) {
    next(err);
  }
};
