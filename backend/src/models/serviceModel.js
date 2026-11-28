import { db } from '../config/db.js';
import { publicWhere, pickLang } from '../utils/visibility.js';
import { Translations } from './translationModel.js';

export const Services = {
  list({ admin, organizationId }) {
    const where = [admin ? '1 = 1' : `s.status = 'published' AND ${publicWhere('o')}`];
    const params = [];
    if (organizationId) { where.push('s.organization_id = ?'); params.push(organizationId); }
    return db.query(
      `SELECT s.id, s.organization_id, s.category_id, s.status, o.name AS organization_name
       FROM support_services s JOIN organizations o ON o.id = s.organization_id
       WHERE ${where.join(' AND ')} ORDER BY o.name, s.id`, params);
  },
  findById: async (id) => (await db.query('SELECT * FROM support_services WHERE id = ?', [id]))[0] || null,
  async insert(conn, { organization_id, category_id, status }) {
    const r = await conn.query('INSERT INTO support_services (organization_id, category_id, status) VALUES (?, ?, ?)', [organization_id, category_id, status]);
    return r.insertId;
  },
  update: (conn, id, { organization_id, category_id, status }) =>
    conn.query('UPDATE support_services SET organization_id = ?, category_id = ?, status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [organization_id, category_id, status, id]),
  remove: (conn, id) => conn.query('DELETE FROM support_services WHERE id = ?', [id]),
};

export async function presentServices(rows, { admin, lang }) {
  const tr = await Translations.forParents('service', rows.map((r) => r.id));
  return rows.map((r) => {
    const t = pickLang(tr.get(r.id), lang);
    return {
      ...r, name: t?.name || null, description: t?.description || null, content_lang: t?.lang || null,
      ...(admin ? { translations: Object.fromEntries(tr.get(r.id).map((x) => [x.lang, x])) } : {}),
    };
  });
}
