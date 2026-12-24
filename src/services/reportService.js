const wasteModel = require('../models/wasteModel');
const { getTodayDateString, isValidDateString, roundWeight } = require('../utils/validators');

const MONTH_NAMES = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember'
];

const SHORT_MONTH_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
  'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'
];

function parseLocalDate(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function formatLocalDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatIndonesianDate(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return `${d} ${SHORT_MONTH_NAMES[m - 1]} ${y}`;
}

function getWeekRange(referenceDateStr = getTodayDateString()) {
  const ref = parseLocalDate(referenceDateStr);
  const dayOfWeek = ref.getDay();
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;

  const start = new Date(ref);
  start.setDate(ref.getDate() + diffToMonday);

  const end = new Date(start);
  end.setDate(start.getDate() + 6);

  return {
    startDate: formatLocalDate(start),
    endDate: formatLocalDate(end)
  };
}

function enumerateDates(startDateStr, endDateStr) {
  const dates = [];
  const current = parseLocalDate(startDateStr);
  const end = parseLocalDate(endDateStr);
  while (current <= end) {
    dates.push(formatLocalDate(current));
    current.setDate(current.getDate() + 1);
  }
  return dates;
}

function buildComparison(currentTotal, previousTotal, label) {
  const diff = roundWeight(currentTotal - previousTotal);
  let percentageChange = null;
  if (previousTotal > 0) {
    percentageChange = roundWeight(((currentTotal - previousTotal) / previousTotal) * 100);
  } else if (currentTotal > 0) {
    percentageChange = 100;
  } else {
    percentageChange = 0;
  }

  let trend = 'same';
  if (diff > 0) trend = 'up';
  if (diff < 0) trend = 'down';

  return {
    label,
    previous_total: roundWeight(previousTotal),
    difference: diff,
    percentage_change: percentageChange,
    trend
  };
}

const reportService = {
  async getDashboardData() {
    const today = getTodayDateString();
    const { startDate: weekStart, endDate: weekEnd } = getWeekRange(today);

    const todayObj = parseLocalDate(today);
    const year = todayObj.getFullYear();
    const month = todayObj.getMonth() + 1;
    const monthPad = String(month).padStart(2, '0');
    const lastDayOfMonth = new Date(year, month, 0).getDate();
    const monthStart = `${year}-${monthPad}-01`;
    const monthEnd = `${year}-${monthPad}-${String(lastDayOfMonth).padStart(2, '0')}`;
    const yearStart = `${year}-01-01`;
    const yearEnd = `${year}-12-31`;

    const trendStartObj = new Date(todayObj);
    trendStartObj.setDate(todayObj.getDate() - 13);
    const trendStart = formatLocalDate(trendStartObj);

    const [
      dailyRows,
      overall,
      categoryComposition,
      dominantType,
      recentRecords,
      todayWeight,
      weekWeight,
      monthWeight,
      yearWeight
    ] = await Promise.all([
      wasteModel.getDailyTotals(trendStart, today),
      wasteModel.getOverallStats(),
      wasteModel.getCategorySummary(),
      wasteModel.getDominantWasteType(),
      wasteModel.getRecent(6),
      wasteModel.getTotalWeightBetween(today, today),
      wasteModel.getTotalWeightBetween(weekStart, weekEnd),
      wasteModel.getTotalWeightBetween(monthStart, monthEnd),
      wasteModel.getTotalWeightBetween(yearStart, yearEnd)
    ]);

    const dailyMap = new Map(dailyRows.map((r) => [r.date, roundWeight(r.total_weight)]));
    const trendDates = enumerateDates(trendStart, today);

    const trendSeries = {
      labels: trendDates.map((d) => {
        const [, m, day] = d.split('-').map(Number);
        return `${day} ${SHORT_MONTH_NAMES[m - 1]}`;
      }),
      dates: trendDates,
      values: trendDates.map((d) => dailyMap.get(d) || 0)
    };

    return {
      reference_date: today,
      stats: {
        today_weight: todayWeight,
        week_weight: weekWeight,
        month_weight: monthWeight,
        year_weight: yearWeight,
        total_records: overall.total_records,
        total_weight: overall.total_weight,
        dominant_type: dominantType
      },
      period_labels: {
        today: formatIndonesianDate(today),
        week: `${formatIndonesianDate(weekStart)} – ${formatIndonesianDate(weekEnd)}`,
        month: `${MONTH_NAMES[month - 1]} ${year}`,
        year: String(year)
      },
      trend: trendSeries,
      category_composition: categoryComposition,
      recent_records: recentRecords
    };
  },

  async generateReport(query = {}) {
    const type = ['weekly', 'monthly', 'yearly', 'custom'].includes(query.type)
      ? query.type
      : 'weekly';

    let startDate;
    let endDate;
    let title;
    let periodLabel;
    let comparison = null;
    let chart = { type: 'daily', labels: [], values: [] };

    if (type === 'weekly') {
      const refDate = isValidDateString(query.date) ? query.date : getTodayDateString();
      const range = getWeekRange(refDate);
      startDate = range.startDate;
      endDate = range.endDate;
      title = 'Laporan Pengelolaan Sampah Mingguan';
      periodLabel = `${formatIndonesianDate(startDate)} – ${formatIndonesianDate(endDate)}`;

      const prevStartObj = parseLocalDate(startDate);
      prevStartObj.setDate(prevStartObj.getDate() - 7);
      const prevEndObj = parseLocalDate(endDate);
      prevEndObj.setDate(prevEndObj.getDate() - 7);
      const [prevTotal, currentTotal] = await Promise.all([
        wasteModel.getTotalWeightBetween(formatLocalDate(prevStartObj), formatLocalDate(prevEndObj)),
        wasteModel.getTotalWeightBetween(startDate, endDate)
      ]);
      comparison = buildComparison(currentTotal, prevTotal, 'Minggu sebelumnya');
    } else if (type === 'monthly') {
      const todayObj = new Date();
      const yearNum = Number(query.year) || todayObj.getFullYear();
      const monthNum = Number(query.month) || todayObj.getMonth() + 1;
      if (monthNum < 1 || monthNum > 12 || yearNum < 2000 || yearNum > 2100) {
        const err = new Error('Bulan atau tahun laporan tidak valid.');
        err.status = 400;
        throw err;
      }

      const monthPad = String(monthNum).padStart(2, '0');
      const lastDay = new Date(yearNum, monthNum, 0).getDate();
      startDate = `${yearNum}-${monthPad}-01`;
      endDate = `${yearNum}-${monthPad}-${String(lastDay).padStart(2, '0')}`;
      title = 'Laporan Pengelolaan Sampah Bulanan';
      periodLabel = `${MONTH_NAMES[monthNum - 1]} ${yearNum}`;

      const prevMonthNum = monthNum === 1 ? 12 : monthNum - 1;
      const prevYearNum = monthNum === 1 ? yearNum - 1 : yearNum;
      const prevMonthPad = String(prevMonthNum).padStart(2, '0');
      const prevLastDay = new Date(prevYearNum, prevMonthNum, 0).getDate();
      const [prevTotal, currentTotal] = await Promise.all([
        wasteModel.getTotalWeightBetween(
          `${prevYearNum}-${prevMonthPad}-01`,
          `${prevYearNum}-${prevMonthPad}-${String(prevLastDay).padStart(2, '0')}`
        ),
        wasteModel.getTotalWeightBetween(startDate, endDate)
      ]);
      comparison = buildComparison(
        currentTotal,
        prevTotal,
        `${MONTH_NAMES[prevMonthNum - 1]} ${prevYearNum}`
      );
    } else if (type === 'yearly') {
      const todayObj = new Date();
      const yearNum = Number(query.year) || todayObj.getFullYear();
      if (yearNum < 2000 || yearNum > 2100) {
        const err = new Error('Tahun laporan tidak valid.');
        err.status = 400;
        throw err;
      }

      startDate = `${yearNum}-01-01`;
      endDate = `${yearNum}-12-31`;
      title = 'Laporan Pengelolaan Sampah Tahunan';
      periodLabel = `Tahun ${yearNum}`;

      const prevYear = yearNum - 1;
      const [prevTotal, currentTotal, monthlyRows] = await Promise.all([
        wasteModel.getTotalWeightBetween(`${prevYear}-01-01`, `${prevYear}-12-31`),
        wasteModel.getTotalWeightBetween(startDate, endDate),
        wasteModel.getMonthlyTotals(yearNum)
      ]);
      comparison = buildComparison(currentTotal, prevTotal, `Tahun ${prevYear}`);

      const monthMap = new Map(monthlyRows.map((r) => [Number(r.month), roundWeight(r.total_weight)]));
      chart = {
        type: 'monthly',
        labels: MONTH_NAMES,
        values: MONTH_NAMES.map((_, idx) => monthMap.get(idx + 1) || 0)
      };
    } else {
      if (!isValidDateString(query.start_date) || !isValidDateString(query.end_date)) {
        const err = new Error('Tanggal mulai dan tanggal selesai wajib diisi dengan format valid.');
        err.status = 400;
        throw err;
      }
      if (query.start_date > query.end_date) {
        const err = new Error('Tanggal mulai tidak boleh lebih besar dari tanggal selesai.');
        err.status = 400;
        throw err;
      }
      startDate = query.start_date;
      endDate = query.end_date;
      title = 'Laporan Pengelolaan Sampah Periode Khusus';
      periodLabel = `${formatIndonesianDate(startDate)} – ${formatIndonesianDate(endDate)}`;
    }

    if (type !== 'yearly') {
      const dates = enumerateDates(startDate, endDate);
      const dailyRows = await wasteModel.getDailyTotals(startDate, endDate);
      const dailyMap = new Map(dailyRows.map((r) => [r.date, roundWeight(r.total_weight)]));

      if (dates.length <= 93) {
        chart = {
          type: 'daily',
          labels: dates.map((d) => {
            const [, m, day] = d.split('-').map(Number);
            return dates.length <= 14 ? `${day} ${SHORT_MONTH_NAMES[m - 1]}` : `${day}/${m}`;
          }),
          values: dates.map((d) => dailyMap.get(d) || 0)
        };
      } else {
        chart = {
          type: 'daily',
          labels: dailyRows.map((r) => formatIndonesianDate(r.date)),
          values: dailyRows.map((r) => roundWeight(r.total_weight))
        };
      }
    }

    const [recordsResult, categorySummary, typeSummary] = await Promise.all([
      wasteModel.getAll({
        start_date: startDate,
        end_date: endDate,
        sort: 'oldest'
      }),
      wasteModel.getCategorySummary(startDate, endDate),
      wasteModel.getTypeSummary(startDate, endDate)
    ]);

    return {
      type,
      title,
      period_label: periodLabel,
      start_date: startDate,
      end_date: endDate,
      total_weight: recordsResult.total_weight,
      total_records: recordsResult.total_records,
      comparison,
      category_summary: categorySummary,
      type_summary: typeSummary,
      chart,
      records: recordsResult.rows
    };
  }
};

module.exports = reportService;
