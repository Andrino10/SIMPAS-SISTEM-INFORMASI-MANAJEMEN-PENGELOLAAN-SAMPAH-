const express = require('express');
const router = express.Router();

const dashboardController = require('../controllers/dashboardController');
const wasteController = require('../controllers/wasteController');
const categoryController = require('../controllers/categoryController');
const reportController = require('../controllers/reportController');
const settingController = require('../controllers/settingController');

// Dashboard
router.get('/dashboard', dashboardController.getDashboard);

// Data Sampah (CRUD)
router.get('/waste-records', wasteController.getRecords);
router.get('/waste-records/:id', wasteController.getRecordById);
router.post('/waste-records', wasteController.createRecord);
router.put('/waste-records/:id', wasteController.updateRecord);
router.delete('/waste-records/:id', wasteController.deleteRecord);

// Kategori Sampah
router.get('/categories', categoryController.getCategories);
router.post('/categories', categoryController.createCategory);
router.put('/categories/:id', categoryController.updateCategory);
router.delete('/categories/:id', categoryController.deleteCategory);

// Jenis Sampah
router.get('/waste-types', categoryController.getTypes);
router.post('/waste-types', categoryController.createType);
router.put('/waste-types/:id', categoryController.updateType);
router.delete('/waste-types/:id', categoryController.deleteType);

// Laporan & Export Excel
router.get('/reports', reportController.getReport);
router.get('/reports/export/excel', reportController.exportExcel);

// Pengaturan & Backup Database
router.get('/settings', settingController.getSettings);
router.put('/settings', settingController.updateSettings);
router.get('/settings/backup', settingController.backupDatabase);

module.exports = router;
