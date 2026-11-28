// Creates the FIRST super administrator. Refuses to run if one already exists.
import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { db, closeDb } from '../src/config/db.js';
import { passwordProblem } from '../src/utils/validate.js';

const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
const name = (process.env.ADMIN_NAME || '').trim();
const password = process.env.ADMIN_PASSWORD || '';

try {
  const [{ n }] = await db.query("SELECT COUNT(*) AS n FROM admin_users WHERE role = 'super_admin'");
  if (Number(n) > 0) {
    console.log('A super administrator already exists. Nothing changed.');
  } else if (!/^\S+@\S+\.\S+$/.test(email) || !name || passwordProblem(password)) {
    console.error(`Set ADMIN_EMAIL, ADMIN_NAME and ADMIN_PASSWORD in backend/.env. ${passwordProblem(password) || ''}`);
    process.exitCode = 1;
  } else {
    await db.query(
      "INSERT INTO admin_users (email, name, password_hash, role) VALUES (?, ?, ?, 'super_admin')",
      [email, name, await bcrypt.hash(password, 12)]
    );
    console.log(`Created super administrator ${email}. Now remove ADMIN_PASSWORD from .env.`);
  }
} finally {
  await closeDb();
}
