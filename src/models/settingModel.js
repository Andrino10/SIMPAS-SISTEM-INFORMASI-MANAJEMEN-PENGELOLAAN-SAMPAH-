const { queryAll, batch } = require('../config/database');

const ALLOWED_KEYS = [
  'organization_name',
  'organization_address',
  'manager_name',
  'weight_unit'
];

const settingModel = {
  async getAll() {
    const rows = await queryAll('SELECT setting_key, setting_value FROM settings');
    const result = {};
    for (const row of rows) {
      result[row.setting_key] = row.setting_value;
    }
    return result;
  },

  async updateMany(updates) {
    const statements = [];
    for (const key of ALLOWED_KEYS) {
      if (Object.prototype.hasOwnProperty.call(updates, key)) {
        const val = String(updates[key] ?? '').trim();
        statements.push({
          sql: `INSERT INTO settings (setting_key, setting_value, updated_at)
                VALUES (?, ?, datetime('now', 'localtime'))
                ON CONFLICT(setting_key)
                DO UPDATE SET setting_value = excluded.setting_value, updated_at = datetime('now', 'localtime')`,
          args: [key, val]
        });
      }
    }
    if (statements.length > 0) {
      await batch(statements, 'write');
    }
    return this.getAll();
  }
};

module.exports = settingModel;
