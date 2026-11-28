import { db } from '../config/db.js';

export const Admins = {
  findByEmail: async (email) => (await db.query('SELECT * FROM admin_users WHERE email = ?', [email]))[0] || null,
  findById: async (id) => (await db.query('SELECT * FROM admin_users WHERE id = ?', [id]))[0] || null,
  list: () => db.query('SELECT id, email, name, role, status, created_at FROM admin_users ORDER BY name'),
  async create({ email, name, passwordHash, role }) {
    const r = await db.query('INSERT INTO admin_users (email, name, password_hash, role) VALUES (?, ?, ?, ?)', [email, name, passwordHash, role]);
    return r.insertId;
  },
  update: (id, { name, role, status }) =>
    db.query('UPDATE admin_users SET name = ?, role = ?, status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [name, role, status, id]),
  setPassword: (id, hash) =>
    db.query('UPDATE admin_users SET password_hash = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [hash, id]),
};

export const Sessions = {
  async create(tokenHash, adminId, expiresAt) {
    await db.query('DELETE FROM admin_sessions WHERE expires_at < ?', [Date.now()]);
    await db.query('INSERT INTO admin_sessions (token_hash, admin_id, expires_at) VALUES (?, ?, ?)', [tokenHash, adminId, expiresAt]);
  },
  remove: (tokenHash) => db.query('DELETE FROM admin_sessions WHERE token_hash = ?', [tokenHash]),
  removeForAdmin: (adminId, exceptHash = '') =>
    db.query('DELETE FROM admin_sessions WHERE admin_id = ? AND token_hash <> ?', [adminId, exceptHash || '']),
  async findAdmin(tokenHash, now) {
    const rows = await db.query(
      `SELECT a.id, a.email, a.name, a.role FROM admin_sessions s
       JOIN admin_users a ON a.id = s.admin_id
       WHERE s.token_hash = ? AND s.expires_at > ? AND a.status = 'active'`, [tokenHash, now]);
    return rows[0] || null;
  },
};

export const Activity = {
  log: (adminId, action, entityType = null, entityId = null) =>
    db.query('INSERT INTO admin_activity_logs (admin_id, action, entity_type, entity_id) VALUES (?, ?, ?, ?)', [adminId, action, entityType, entityId]),
  recent: () => db.query(
    `SELECT l.id, l.action, l.entity_type, l.entity_id, l.created_at, a.name AS admin_name
     FROM admin_activity_logs l LEFT JOIN admin_users a ON a.id = l.admin_id
     ORDER BY l.id DESC LIMIT 50`),
};
