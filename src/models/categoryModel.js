const { queryAll, queryGet, execute } = require('../config/database');

const categoryModel = {
  async getAllCategories() {
    return queryAll(
      `SELECT
        c.id,
        c.category_name,
        c.description,
        c.created_at,
        COUNT(DISTINCT t.id) AS type_count,
        COUNT(DISTINCT r.id) AS record_count
      FROM waste_categories c
      LEFT JOIN waste_types t ON t.category_id = c.id
      LEFT JOIN waste_records r ON r.category_id = c.id
      GROUP BY c.id
      ORDER BY c.id ASC`
    );
  },

  async getCategoryById(id) {
    return queryGet(
      'SELECT id, category_name, description, created_at FROM waste_categories WHERE id = ?',
      [id]
    );
  },

  async createCategory({ category_name, description }) {
    const result = await execute(
      'INSERT INTO waste_categories (category_name, description) VALUES (?, ?)',
      [category_name, description || null]
    );
    return this.getCategoryById(result.lastInsertRowid);
  },

  async updateCategory(id, { category_name, description }) {
    await execute(
      'UPDATE waste_categories SET category_name = ?, description = ? WHERE id = ?',
      [category_name, description || null, id]
    );
    return this.getCategoryById(id);
  },

  async deleteCategory(id) {
    const typeRow = await queryGet(
      'SELECT COUNT(*) AS count FROM waste_types WHERE category_id = ?',
      [id]
    );
    if (Number(typeRow?.count || 0) > 0) {
      const error = new Error('Kategori tidak dapat dihapus karena masih memiliki jenis sampah.');
      error.status = 409;
      throw error;
    }

    const recordRow = await queryGet(
      'SELECT COUNT(*) AS count FROM waste_records WHERE category_id = ?',
      [id]
    );
    if (Number(recordRow?.count || 0) > 0) {
      const error = new Error('Kategori tidak dapat dihapus karena sudah digunakan pada data pencatatan.');
      error.status = 409;
      throw error;
    }

    const result = await execute('DELETE FROM waste_categories WHERE id = ?', [id]);
    return result.changes > 0;
  },

  async getAllTypes(categoryId = null) {
    if (categoryId) {
      return queryAll(
        `SELECT
          t.id,
          t.category_id,
          c.category_name,
          t.type_name,
          t.description,
          t.created_at,
          COUNT(r.id) AS record_count
        FROM waste_types t
        INNER JOIN waste_categories c ON c.id = t.category_id
        LEFT JOIN waste_records r ON r.waste_type_id = t.id
        WHERE t.category_id = ?
        GROUP BY t.id
        ORDER BY t.type_name ASC`,
        [categoryId]
      );
    }

    return queryAll(
      `SELECT
        t.id,
        t.category_id,
        c.category_name,
        t.type_name,
        t.description,
        t.created_at,
        COUNT(r.id) AS record_count
      FROM waste_types t
      INNER JOIN waste_categories c ON c.id = t.category_id
      LEFT JOIN waste_records r ON r.waste_type_id = t.id
      GROUP BY t.id
      ORDER BY c.id ASC, t.type_name ASC`
    );
  },

  async getTypeById(id) {
    return queryGet(
      `SELECT
        t.id,
        t.category_id,
        c.category_name,
        t.type_name,
        t.description,
        t.created_at
      FROM waste_types t
      INNER JOIN waste_categories c ON c.id = t.category_id
      WHERE t.id = ?`,
      [id]
    );
  },

  async createType({ category_id, type_name, description }) {
    const result = await execute(
      'INSERT INTO waste_types (category_id, type_name, description) VALUES (?, ?, ?)',
      [category_id, type_name, description || null]
    );
    return this.getTypeById(result.lastInsertRowid);
  },

  async updateType(id, { category_id, type_name, description }) {
    await execute(
      'UPDATE waste_types SET category_id = ?, type_name = ?, description = ? WHERE id = ?',
      [category_id, type_name, description || null, id]
    );
    return this.getTypeById(id);
  },

  async countRecordsByTypeId(typeId) {
    const row = await queryGet(
      'SELECT COUNT(*) AS count FROM waste_records WHERE waste_type_id = ?',
      [typeId]
    );
    return Number(row?.count || 0);
  },

  async deleteType(id) {
    const recordCount = await this.countRecordsByTypeId(id);
    if (recordCount > 0) {
      const error = new Error(
        `Jenis sampah tidak dapat dihapus karena masih digunakan pada ${recordCount} data pencatatan.`
      );
      error.status = 409;
      throw error;
    }

    const result = await execute('DELETE FROM waste_types WHERE id = ?', [id]);
    return result.changes > 0;
  }
};

module.exports = categoryModel;
