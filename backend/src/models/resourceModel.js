import { db } from '../config/db.js';
import { publicWhere } from '../utils/visibility.js';

export const Resources = {
  list({ admin, countryId, categoryId, id }) {
    const where = [admin ? '1 = 1' : publicWhere('r')];
    const params = [];
    if (id) { where.push('r.id = ?'); params.push(id); }
    // Country filter also keeps resources that apply to every country.
    if (countryId) { where.push('(r.country_id = ? OR r.country_id IS NULL)'); params.push(countryId); }
    if (categoryId) { where.push('r.category_id = ?'); params.push(categoryId); }
    return db.query(
      `SELECT r.*, a.name AS reviewer_name FROM safety_resources r
       LEFT JOIN admin_users a ON a.id = r.reviewed_by
       WHERE ${where.join(' AND ')} ORDER BY r.id DESC`, params);
  },
  async insert(conn, d) {
    const r = await conn.query('INSERT INTO safety_resources (category_id, country_id, source_url, internal_notes) VALUES (?, ?, ?, ?)',
      [d.category_id, d.country_id, d.source_url, d.internal_notes]);
    return r.insertId;
  },
  update: (conn, id, d) =>
    conn.query('UPDATE safety_resources SET category_id = ?, country_id = ?, source_url = ?, internal_notes = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [d.category_id, d.country_id, d.source_url, d.internal_notes, id]),
};
