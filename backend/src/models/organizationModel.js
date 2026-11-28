import { db } from '../config/db.js';
import { publicWhere } from '../utils/visibility.js';

export const ORG_FIELDS = ['country_id', 'name', 'phone', 'email', 'website', 'address', 'source_url', 'internal_notes'];

const like = (s) => `%${s.replace(/[!%_]/g, '!$&')}%`;

export const Organizations = {
  list({ admin, countryId, categoryId, status, search }) {
    const where = [admin ? '1 = 1' : publicWhere('o')];
    const params = [];
    if (!admin) where.push("c.status = 'active'");
    if (countryId) { where.push('o.country_id = ?'); params.push(countryId); }
    if (categoryId) {
      where.push('EXISTS (SELECT 1 FROM organization_categories oc WHERE oc.organization_id = o.id AND oc.category_id = ?)');
      params.push(categoryId);
    }
    if (admin && status) { where.push('o.status = ?'); params.push(status); }
    if (search) {
      // Public search must never match internal notes or unpublished services.
      const svc = admin ? '' : "AND s.status = 'published'";
      where.push(`(o.name LIKE ? ESCAPE '!' OR o.address LIKE ? ESCAPE '!'
        OR EXISTS (SELECT 1 FROM organization_translations t WHERE t.organization_id = o.id AND t.description LIKE ? ESCAPE '!')
        OR EXISTS (SELECT 1 FROM support_services s JOIN support_service_translations st ON st.service_id = s.id
                   WHERE s.organization_id = o.id ${svc} AND st.name LIKE ? ESCAPE '!'))`);
      params.push(like(search), like(search), like(search), like(search));
    }
    return db.query(
      `SELECT o.*, c.code AS country_code, a.name AS reviewer_name FROM organizations o
       JOIN countries c ON c.id = o.country_id
       LEFT JOIN admin_users a ON a.id = o.reviewed_by
       WHERE ${where.join(' AND ')} ORDER BY o.name`, params);
  },
  async findById(id, { admin }) {
    const rows = await db.query(
      `SELECT o.*, c.code AS country_code, a.name AS reviewer_name FROM organizations o
       JOIN countries c ON c.id = o.country_id
       LEFT JOIN admin_users a ON a.id = o.reviewed_by
       WHERE o.id = ? ${admin ? '' : `AND ${publicWhere('o')} AND c.status = 'active'`}`, [id]);
    return rows[0] || null;
  },
  async links(ids) {
    const cats = new Map(ids.map((i) => [i, []]));
    const langs = new Map(ids.map((i) => [i, []]));
    if (ids.length) {
      const marks = ids.map(() => '?').join(',');
      for (const r of await db.query(`SELECT * FROM organization_categories WHERE organization_id IN (${marks})`, ids)) cats.get(r.organization_id).push(r.category_id);
      for (const r of await db.query(`SELECT * FROM organization_languages WHERE organization_id IN (${marks})`, ids)) langs.get(r.organization_id).push(r.language_code);
    }
    return { cats, langs };
  },
  async insert(conn, data) {
    const r = await conn.query(
      `INSERT INTO organizations (${ORG_FIELDS.join(', ')}) VALUES (${ORG_FIELDS.map(() => '?').join(', ')})`,
      ORG_FIELDS.map((f) => data[f] ?? null));
    return r.insertId;
  },
  update(conn, id, data) {
    const cols = ORG_FIELDS.filter((f) => data[f] !== undefined);
    if (!cols.length) return null;
    return conn.query(`UPDATE organizations SET ${cols.map((c) => `${c} = ?`).join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
      [...cols.map((c) => data[c]), id]);
  },
  async setCategories(conn, id, list) {
    await conn.query('DELETE FROM organization_categories WHERE organization_id = ?', [id]);
    for (const c of list) await conn.query('INSERT INTO organization_categories (organization_id, category_id) VALUES (?, ?)', [id, c]);
  },
  async setLanguages(conn, id, list) {
    await conn.query('DELETE FROM organization_languages WHERE organization_id = ?', [id]);
    for (const c of list) await conn.query('INSERT INTO organization_languages (organization_id, language_code) VALUES (?, ?)', [id, c]);
  },
};
