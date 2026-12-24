const reportService = require('../services/reportService');
const settingModel = require('../models/settingModel');
const { buildReportWorkbook } = require('../services/excelService');

exports.getReport = async (req, res, next) => {
  try {
    const [report, settings] = await Promise.all([
      reportService.generateReport(req.query),
      settingModel.getAll()
    ]);
    res.json({
      success: true,
      data: report,
      settings
    });
  } catch (err) {
    next(err);
  }
};

exports.exportExcel = async (req, res, next) => {
  try {
    const [report, settings] = await Promise.all([
      reportService.generateReport(req.query),
      settingModel.getAll()
    ]);
    const workbook = await buildReportWorkbook(report, settings);

    const safePeriod = `${report.type}_${report.start_date}_${report.end_date}`.replace(/[^a-zA-Z0-9_-]/g, '_');
    const filename = `Laporan_SIMPAS_${safePeriod}.xlsx`;

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

    await workbook.xlsx.write(res);
    res.end();
  } catch (err) {
    next(err);
  }
};
