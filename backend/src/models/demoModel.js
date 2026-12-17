import { createHash, randomBytes } from 'node:crypto';
import { db } from '../config/db.js';

const hash = (token) => createHash('sha256').update(token).digest('hex');
let ready;
let memoryOnly = false;
const memorySessions = new Map();
const memoryEvents = new Map();
async function ensureTable() {
  if (memoryOnly) return;
  ready ||= db.query(`CREATE TABLE IF NOT EXISTS demo_sessions (
    token_hash CHAR(64) NOT NULL PRIMARY KEY,
    expires_at BIGINT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    last_seen_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
  try { await ready; } catch { memoryOnly = true; }
}

export const DemoSessions = {
  async create(expiresAt) {
    await ensureTable();
    const token = randomBytes(32).toString('hex');
    memoryEvents.set(hash(token), []);
    if (memoryOnly) {
      for (const [key, session] of memorySessions) if (session.expiresAt <= Date.now()) memorySessions.delete(key);
      memorySessions.set(hash(token), { expiresAt });
      return token;
    }
    await db.query('DELETE FROM demo_sessions WHERE expires_at <= ?', [Date.now()]);
    await db.query('INSERT INTO demo_sessions (token_hash, expires_at) VALUES (?, ?)', [hash(token), expiresAt]);
    return token;
  },
  async find(token) {
    if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
    await ensureTable();
    if (memoryOnly) {
      const session = memorySessions.get(hash(token));
      if (!session || session.expiresAt <= Date.now()) { memorySessions.delete(hash(token)); return null; }
      return { id: hash(token).slice(0, 12), expiresAt: session.expiresAt };
    }
    const rows = await db.query('SELECT token_hash, expires_at FROM demo_sessions WHERE token_hash = ? AND expires_at > ?', [hash(token), Date.now()]);
    if (!rows[0]) return null;
    await db.query('UPDATE demo_sessions SET last_seen_at = CURRENT_TIMESTAMP WHERE token_hash = ?', [rows[0].token_hash]);
    return { id: rows[0].token_hash.slice(0, 12), expiresAt: Number(rows[0].expires_at) };
  },
  async remove(token) {
    if (!token) return;
    await ensureTable();
    if (memoryOnly) { memorySessions.delete(hash(token)); memoryEvents.delete(hash(token)); return; }
    await db.query('DELETE FROM demo_sessions WHERE token_hash = ?', [hash(token)]);
  },
  async record(token, event) {
    await ensureTable();
    const key = hash(token);
    const list = memoryEvents.get(key) || [];
    list.push({ ...event, id: `${event.type}-${key.slice(0, 6)}-${list.length + 1}`, created_at: new Date().toISOString() });
    memoryEvents.set(key, list);
  },
  async events(token) {
    await ensureTable();
    return memoryEvents.get(hash(token)) || [];
  },
  async updateEvent(token, id, changes) {
    await ensureTable();
    const list = memoryEvents.get(hash(token)) || [];
    const event = list.find((item) => item.id === id);
    if (!event) return false;
    Object.assign(event, changes);
    return true;
  },
  async deleteEvent(token, id) {
    await ensureTable();
    const key = hash(token);
    const list = memoryEvents.get(key) || [];
    const next = list.filter((item) => item.id !== id);
    memoryEvents.set(key, next);
    return next.length !== list.length;
  },
  async reset(token) {
    await ensureTable();
    memoryEvents.set(hash(token), []);
  },
};
