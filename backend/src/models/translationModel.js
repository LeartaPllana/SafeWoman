// Table and column names come only from this fixed map, never from user input.
import { db } from '../config/db.js';

export const TRANSLATABLE = {
  organization: { table: 'organization_translations', fk: 'organization_id', parent: 'organizations',
    fields: { description: { type: 'string', max: 5000 }, access_instructions: { type: 'string', max: 3000 }, opening_hours: { type: 'string', max: 300 } } },
  service: { table: 'support_service_translations', fk: 'service_id', parent: 'support_services',
    fields: { name: { type: 'string', max: 200, required: true }, description: { type: 'string', max: 3000 } } },
  resource: { table: 'safety_resource_translations', fk: 'resource_id', parent: 'safety_resources',
    fields: { title: { type: 'string', max: 200, required: true }, body: { type: 'string', max: 20000, required: true } } },
  category: { table: 'category_translations', fk: 'category_id', parent: 'categories',
    fields: { name: { type: 'string', max: 120, required: true } } },
  country: { table: 'country_translations', fk: 'country_id', parent: 'countries',
    fields: { name: { type: 'string', max: 120, required: true } } },
};

export const Translations = {
  async forParents(entity, ids) {
    const map = new Map(ids.map((id) => [id, []]));
    if (!ids.length) return map;
    const { table, fk, fields } = TRANSLATABLE[entity];
    const rows = await db.query(
      `SELECT id, ${fk} AS parent_id, lang, ${Object.keys(fields).join(', ')} FROM ${table}
       WHERE ${fk} IN (${ids.map(() => '?').join(',')}) ORDER BY lang`, ids);
    for (const r of rows) map.get(r.parent_id)?.push(r);
    return map;
  },
  async parentExists(entity, id) {
    const rows = await db.query(`SELECT id FROM ${TRANSLATABLE[entity].parent} WHERE id = ?`, [id]);
    return rows.length > 0;
  },
  async findById(entity, id) {
    const { table, fk } = TRANSLATABLE[entity];
    return (await db.query(`SELECT *, ${fk} AS parent_id FROM ${table} WHERE id = ?`, [id]))[0] || null;
  },
  async upsert(entity, parentId, lang, values, conn = db) {
    const { table, fk, fields } = TRANSLATABLE[entity];
    const cols = Object.keys(fields);
    const vals = cols.map((c) => values[c] ?? null);
    const [row] = await conn.query(`SELECT id FROM ${table} WHERE ${fk} = ? AND lang = ?`, [parentId, lang]);
    if (row) {
      await conn.query(`UPDATE ${table} SET ${cols.map((c) => `${c} = ?`).join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`, [...vals, row.id]);
      return row.id;
    }
    const r = await conn.query(
      `INSERT INTO ${table} (${fk}, lang, ${cols.join(', ')}) VALUES (?, ?, ${cols.map(() => '?').join(', ')})`,
      [parentId, lang, ...vals]);
    return r.insertId;
  },
};
