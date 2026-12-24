const reportService = require('../services/reportService');

exports.getDashboard = async (req, res, next) => {
  try {
    const data = await reportService.getDashboardData();
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
};
