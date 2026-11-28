import mysql from 'mysql2/promise';
import { env } from './env.js';

const pool = mysql.createPool({
  ...env.db,
  charset: 'utf8mb4',
  dateStrings: true,
  waitForConnections: true,
  connectionLimit: 10,
});

// The UI reads timestamps as UTC, so every MySQL session must produce UTC.
pool.on?.('connection', (connection) => connection.query("SET time_zone = '+00:00'"));

// Every value goes through execute(), i.e. a server-side prepared statement.
const wrap = (conn) => ({
  async query(sql, params = []) {
    const [result] = await conn.execute(sql, params);
    return result;
  },
});

export const db = {
  ...wrap(pool),
  async transaction(work) {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      const out = await work(wrap(conn));
      await conn.commit();
      return out;
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  },
};

export const closeDb = () => pool.end();
