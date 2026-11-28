// Verification workflow shared by organizations and safety resources.
import { db } from '../config/db.js';

export const REVIEWABLE = {
  organization: { table: 'organizations', logColumn: 'organization_id' },
  resource: { table: 'safety_resources', logColumn: 'resource_id' },
};

export const Reviews = {
  async find(type, id) {
    return (await db.query(`SELECT * FROM ${REVIEWABLE[type].table} WHERE id = ?`, [id]))[0] || null;
  },

  /** Any change to public content withdraws a verified item until it is reviewed again. */
  async invalidate(type, id, adminId, conn = db) {
    const { table, logColumn } = REVIEWABLE[type];
    const [row] = await conn.query(`SELECT status FROM ${table} WHERE id = ?`, [id]);
    if (row?.status !== 'verified') return false;
    await conn.query(`UPDATE ${table} SET status = 'needs_review', is_published = 0, updated_at = CURRENT_TIMESTAMP WHERE id = ?`, [id]);
    await conn.query(
      `INSERT INTO verification_logs (${logColumn}, admin_id, from_status, to_status, notes) VALUES (?, ?, 'verified', 'needs_review', ?)`,
      [id, adminId, 'Automatic: public content was changed.']);
    return true;
  },

  async setStatus(type, id, adminId, fromStatus, toStatus, notes) {
    const { table, logColumn } = REVIEWABLE[type];
    return db.transaction(async (conn) => {
      const extra = toStatus === 'verified' ? ', verified_at = CURRENT_TIMESTAMP' : ', is_published = 0';
      await conn.query(
        `UPDATE ${table} SET status = ?, reviewed_by = ?, last_reviewed_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP ${extra} WHERE id = ?`,
        [toStatus, adminId, id]);
      const r = await conn.query(
        `INSERT INTO verification_logs (${logColumn}, admin_id, from_status, to_status, notes) VALUES (?, ?, ?, ?, ?)`,
        [id, adminId, fromStatus, toStatus, notes]);
      return r.insertId;
    });
  },

  setPublished: (type, id, published) =>
    db.query(`UPDATE ${REVIEWABLE[type].table} SET is_published = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`, [published ? 1 : 0, id]),

  logs: () => db.query(
    `SELECT v.id, v.organization_id, v.resource_id, v.from_status, v.to_status, v.notes, v.created_at,
            a.name AS admin_name, o.name AS organization_name
     FROM verification_logs v
     LEFT JOIN admin_users a ON a.id = v.admin_id
     LEFT JOIN organizations o ON o.id = v.organization_id
     ORDER BY v.id DESC LIMIT 200`),
  updateNotes: (id, notes) => db.query('UPDATE verification_logs SET notes = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [notes, id]),
};
