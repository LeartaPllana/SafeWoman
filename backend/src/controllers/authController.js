import bcrypt from 'bcryptjs';
import { Admins, Activity, Sessions } from '../models/adminModel.js';
import { startSession, endSession, currentTokenHash } from '../middleware/auth.js';
import { HttpError, invalid } from '../utils/errors.js';
import { validate, passwordProblem } from '../utils/validate.js';

// Compared against when the email is unknown, so timing does not reveal accounts.
const dummyHash = bcrypt.hash('not-a-real-password', 12);

export async function login(req, res) {
  const { email, password } = validate(req.body, {
    email: { type: 'string', required: true, max: 190 },
    password: { type: 'string', required: true, max: 200 },
  });
  const admin = await Admins.findByEmail(email.toLowerCase());
  // validate() trims strings; compare the password exactly as typed.
  const ok = await bcrypt.compare(String(req.body.password ?? password), admin ? admin.password_hash : await dummyHash);
  if (!admin || !ok || admin.status !== 'active') throw new HttpError(401, 'invalid_credentials');
  await endSession(req, res);
  await startSession(res, admin.id);
  await Activity.log(admin.id, 'login');
  res.json({ admin: { id: admin.id, email: admin.email, name: admin.name, role: admin.role } });
}

export async function logout(req, res) {
  await endSession(req, res);
  res.json({ ok: true });
}

export const me = async (req, res) => res.json({ admin: req.admin });

export async function changePassword(req, res) {
  const current = String(req.body?.current_password ?? '');
  const next = String(req.body?.new_password ?? '');
  if (passwordProblem(next)) throw invalid({ new_password: 'weak' });
  const admin = await Admins.findById(req.admin.id);
  if (!(await bcrypt.compare(current, admin.password_hash))) throw invalid({ current_password: 'invalid' });
  await Admins.setPassword(admin.id, await bcrypt.hash(next, 12));
  await Sessions.removeForAdmin(admin.id, currentTokenHash(req));
  await Activity.log(admin.id, 'password_change', 'admin_user', admin.id);
  res.json({ ok: true });
}
