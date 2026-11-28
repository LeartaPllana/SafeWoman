// Overview statistics, administrator accounts, settings.
import bcrypt from 'bcryptjs';
import { db } from '../config/db.js';
import { Admins, Sessions, Activity } from '../models/adminModel.js';
import { HttpError, notFound, invalid } from '../utils/errors.js';
import { validate, parseId, passwordProblem } from '../utils/validate.js';
import { publicWhere } from '../utils/visibility.js';

const count = async (sql, params = []) => Number((await db.query(sql, params))[0].n);

export async function stats(_req, res) {
  const [setting] = await db.query("SELECT setting_value FROM app_settings WHERE setting_key = 'review_interval_days'");
  const cutoff = new Date(Date.now() - (Number(setting?.setting_value) || 180) * 86400000).toISOString().slice(0, 19).replace('T', ' ');
  const due = "(status IN ('pending','needs_review') OR (status = 'verified' AND last_reviewed_at < ?))";
  res.json({
    data: {
      total_organizations: await count("SELECT COUNT(*) AS n FROM organizations WHERE status <> 'archived'"),
      verified_organizations: await count("SELECT COUNT(*) AS n FROM organizations WHERE status = 'verified'"),
      pending_organizations: await count("SELECT COUNT(*) AS n FROM organizations WHERE status = 'pending'"),
      published_services: await count(`SELECT COUNT(*) AS n FROM support_services s JOIN organizations o ON o.id = s.organization_id WHERE s.status = 'published' AND ${publicWhere('o')}`),
      available_countries: await count("SELECT COUNT(*) AS n FROM countries WHERE status = 'active'"),
      requiring_review: (await count(`SELECT COUNT(*) AS n FROM organizations WHERE ${due}`, [cutoff])) +
        (await count(`SELECT COUNT(*) AS n FROM safety_resources WHERE ${due}`, [cutoff])),
      by_status: await db.query('SELECT status, COUNT(*) AS n FROM organizations GROUP BY status'),
      activity: await Activity.recent(),
    },
  });
}

const ROLE = { type: 'enum', values: ['super_admin', 'editor', 'reviewer'], required: true };

export const listAdmins = async (_req, res) => res.json({ data: await Admins.list() });

export async function createAdmin(req, res) {
  const d = validate(req.body, { email: { type: 'email', required: true }, name: { type: 'string', max: 120, required: true }, role: ROLE });
  const password = String(req.body.password ?? '');
  if (passwordProblem(password)) throw invalid({ password: 'weak' });
  const id = await Admins.create({ email: d.email.toLowerCase(), name: d.name, role: d.role, passwordHash: await bcrypt.hash(password, 12) });
  await Activity.log(req.admin.id, 'create', 'admin_user', id);
  res.status(201).json({ data: { id } });
}

export async function updateAdmin(req, res) {
  const id = parseId(req.params.id);
  const target = await Admins.findById(id);
  if (!target) throw notFound();
  const d = validate(req.body, { name: { type: 'string', max: 120, required: true }, role: ROLE, status: { type: 'enum', values: ['active', 'disabled'], required: true } });
  // Prevents an administrator from locking everyone out.
  if (id === req.admin.id && (d.role !== target.role || d.status !== 'active')) throw new HttpError(409, 'cannot_change_own_access');
  await Admins.update(id, d);
  if (d.status === 'disabled' || d.role !== target.role) await Sessions.removeForAdmin(id);
  await Activity.log(req.admin.id, 'update', 'admin_user', id);
  res.json({ ok: true });
}

export async function getSettings(_req, res) {
  const rows = await db.query('SELECT setting_key, setting_value FROM app_settings');
  res.json({ data: Object.fromEntries(rows.map((r) => [r.setting_key, r.setting_value])) });
}

export async function updateSettings(req, res) {
  const d = validate(req.body, { review_interval_days: { type: 'int', min: 30, max: 730, required: true } });
  await db.query("UPDATE app_settings SET setting_value = ?, updated_at = CURRENT_TIMESTAMP WHERE setting_key = 'review_interval_days'", [String(d.review_interval_days)]);
  await Activity.log(req.admin.id, 'update_settings');
  res.json({ ok: true });
}
