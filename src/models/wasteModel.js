const { queryAll, queryGet, execute } = require('../config/database');
const { roundWeight } = require('../utils/validators');

const wasteModel = {
  /**
   * Mengambil daftar data pencatatan sampah dengan pencarian, filter, dan pengurutan.
   */
  async getAll(filters = {}) {
    const conditions = [];
    const params = [];

    if (filters.search) {
      const keyword = `%${filters.search}%`;
      conditions.push(
        '(r.officer_name LIKE ? OR r.waste_source LIKE ? OR c.category_name LIKE ? OR t.type_name LIKE ? OR COALESCE(r.notes, \'\') LIKE ?)'
      );
      params.push(keyword, keyword, keyword, keyword, keyword);
    }

    if (filters.start_date) {
      conditions.push('r.record_date >= ?');
      params.push(filters.start_date);
    }

    if (filters.end_date) {
      conditions.push('r.record_date <= ?');
      params.push(filters.end_date);
    }

    if (filters.category_id) {
      conditions.push('r.category_id = ?');
      params.push(filters.category_id);
    }

    if (filters.waste_type_id) {
      conditions.push('r.waste_type_id = ?');
      params.push(filters.waste_type_id);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const orderDirection = filters.sort === 'oldest' ? 'ASC' : 'DESC';

    const rows = await queryAll(
      `SELECT
        r.id,
        r.record_date,
        r.officer_name,
        r.waste_source,
        r.category_id,
        c.category_name,
        r.waste_type_id,
        t.type_name,
        ROUND(r.weight_kg, 2) AS weight_kg,
        r.notes,
        r.created_at,
        r.updated_at
      FROM waste_records r
      INNER JOIN waste_categories c ON c.id = r.category_id
      INNER JOIN waste_types t ON t.id = r.waste_type_id
      ${whereClause}
      ORDER BY r.record_date ${orderDirection}, r.id ${orderDirection}`,
      params
    );

    const summary = await queryGet(
      `SELECT
        COUNT(*) AS total_records,
        COALESCE(ROUND(SUM(r.weight_kg), 2), 0) AS total_weight
      FROM waste_records r
      INNER JOIN waste_categories c ON c.id = r.category_id
      INNER JOIN waste_types t ON t.id = r.waste_type_id
      ${whereClause}`,
      params
    );

    return {
      rows,
      total_records: Number(summary?.total_records || 0),
      total_weight: roundWeight(summary?.total_weight || 0)
    };
  },

  async getById(id) {
    return queryGet(
      `SELECT
        r.id,
        r.record_date,
        r.officer_name,
        r.waste_source,
        r.category_id,
        c.category_name,
        r.waste_type_id,
        t.type_name,
        ROUND(r.weight_kg, 2) AS weight_kg,
        r.notes,
        r.created_at,
        r.updated_at
      FROM waste_records r
      INNER JOIN waste_categories c ON c.id = r.category_id
      INNER JOIN waste_types t ON t.id = r.waste_type_id
      WHERE r.id = ?`,
      [id]
    );
  },

  async getRecent(limit = 7) {
    return queryAll(
      `SELECT
        r.id,
        r.record_date,
        r.officer_name,
        r.waste_source,
        c.category_name,
        t.type_name,
        ROUND(r.weight_kg, 2) AS weight_kg,
        r.notes
      FROM waste_records r
      INNER JOIN waste_categories c ON c.id = r.category_id
      INNER JOIN waste_types t ON t.id = r.waste_type_id
      ORDER BY r.record_date DESC, r.id DESC
      LIMIT ?`,
      [limit]
    );
  },

  async create(data) {
    const result = await execute(
      `INSERT INTO waste_records
        (record_date, officer_name, waste_source, category_id, waste_type_id, weight_kg, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        data.record_date,
        data.officer_name,
        data.waste_source,
        data.category_id,
        data.waste_type_id,
        roundWeight(data.weight_kg),
        data.notes
      ]
    );
    return this.getById(result.lastInsertRowid);
  },

  async update(id, data) {
    await execute(
      `UPDATE waste_records
      SET
        record_date = ?,
        officer_name = ?,
        waste_source = ?,
        category_id = ?,
        waste_type_id = ?,
        weight_kg = ?,
        notes = ?,
        updated_at = datetime('now', 'localtime')
      WHERE id = ?`,
      [
        data.record_date,
        data.officer_name,
        data.waste_source,
        data.category_id,
        data.waste_type_id,
        roundWeight(data.weight_kg),
        data.notes,
        id
      ]
    );
    return this.getById(id);
  },

  async delete(id) {
    const result = await execute('DELETE FROM waste_records WHERE id = ?', [id]);
    return result.changes > 0;
  },

  async getTotalWeightBetween(startDate, endDate) {
    const row = await queryGet(
      `SELECT COALESCE(SUM(weight_kg), 0) AS total
      FROM waste_records
      WHERE record_date >= ? AND record_date <= ?`,
      [startDate, endDate]
    );
    return roundWeight(row?.total || 0);
  },

  async getOverallStats() {
    const row = await queryGet(
      `SELECT
        COUNT(*) AS total_records,
        COALESCE(SUM(weight_kg), 0) AS total_weight
      FROM waste_records`
    );
    return {
      total_records: Number(row?.total_records || 0),
      total_weight: roundWeight(row?.total_weight || 0)
    };
  },

  async getDominantWasteType() {
    return queryGet(
      `SELECT
        t.type_name,
        c.category_name,
        ROUND(SUM(r.weight_kg), 2) AS total_weight,
        COUNT(r.id) AS record_count
      FROM waste_records r
      INNER JOIN waste_types t ON t.id = r.waste_type_id
      INNER JOIN waste_categories c ON c.id = r.category_id
      GROUP BY r.waste_type_id
      ORDER BY total_weight DESC, record_count DESC
      LIMIT 1`
    );
  },

  async getCategorySummary(startDate = null, endDate = null) {
    let rows;
    if (startDate && endDate) {
      rows = await queryAll(
        `SELECT
          c.id,
          c.category_name,
          COALESCE(SUM(r.weight_kg), 0) AS total_weight,
          COUNT(r.id) AS record_count
        FROM waste_categories c
        LEFT JOIN waste_records r
          ON r.category_id = c.id
          AND r.record_date >= ?
          AND r.record_date <= ?
        GROUP BY c.id
        ORDER BY c.id ASC`,
        [startDate, endDate]
      );
    } else {
      rows = await queryAll(
        `SELECT
          c.id,
          c.category_name,
          COALESCE(SUM(r.weight_kg), 0) AS total_weight,
          COUNT(r.id) AS record_count
        FROM waste_categories c
        LEFT JOIN waste_records r ON r.category_id = c.id
        GROUP BY c.id
        ORDER BY c.id ASC`
      );
    }

    const grandTotal = roundWeight(rows.reduce((sum, item) => sum + Number(item.total_weight || 0), 0));

    return rows.map((item) => {
      const weight = roundWeight(item.total_weight);
      const percentage = grandTotal > 0 ? roundWeight((weight / grandTotal) * 100) : 0;
      return {
        id: item.id,
        category_name: item.category_name,
        total_weight: weight,
        record_count: Number(item.record_count || 0),
        percentage
      };
    });
  },

  async getTypeSummary(startDate, endDate) {
    const rows = await queryAll(
      `SELECT
        t.id,
        t.type_name,
        c.id AS category_id,
        c.category_name,
        COALESCE(SUM(r.weight_kg), 0) AS total_weight,
        COUNT(r.id) AS record_count
      FROM waste_records r
      INNER JOIN waste_types t ON t.id = r.waste_type_id
      INNER JOIN waste_categories c ON c.id = r.category_id
      WHERE r.record_date >= ? AND r.record_date <= ?
      GROUP BY t.id
      ORDER BY total_weight DESC, t.type_name ASC`,
      [startDate, endDate]
    );

    const grandTotal = roundWeight(rows.reduce((sum, item) => sum + Number(item.total_weight || 0), 0));

    return rows.map((item) => {
      const weight = roundWeight(item.total_weight);
      return {
        id: item.id,
        type_name: item.type_name,
        category_id: item.category_id,
        category_name: item.category_name,
        total_weight: weight,
        record_count: Number(item.record_count || 0),
        percentage: grandTotal > 0 ? roundWeight((weight / grandTotal) * 100) : 0
      };
    });
  },

  async getDailyTotals(startDate, endDate) {
    return queryAll(
      `SELECT
        record_date AS date,
        ROUND(SUM(weight_kg), 2) AS total_weight,
        COUNT(*) AS record_count
      FROM waste_records
      WHERE record_date >= ? AND record_date <= ?
      GROUP BY record_date
      ORDER BY record_date ASC`,
      [startDate, endDate]
    );
  },

  async getMonthlyTotals(year) {
    const startDate = `${year}-01-01`;
    const endDate = `${year}-12-31`;
    return queryAll(
      `SELECT
        CAST(strftime('%m', record_date) AS INTEGER) AS month,
        ROUND(SUM(weight_kg), 2) AS total_weight,
        COUNT(*) AS record_count
      FROM waste_records
      WHERE record_date >= ? AND record_date <= ?
      GROUP BY month
      ORDER BY month ASC`,
      [startDate, endDate]
    );
  }
};

module.exports = wasteModel;
