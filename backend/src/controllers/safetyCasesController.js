import { db } from '../config/db.js';
import { EmergencyCases, UserActivity } from '../models/safetyCasesModel.js';
import { Activity } from '../models/adminModel.js';
import { HttpError, notFound, invalid } from '../utils/errors.js';
import { validate, parseId } from '../utils/validate.js';
import { env } from '../config/env.js';

const EVENT_TYPES = ['sos_activation', 'guide_category_opened', 'ai_safety_session_started', 'fake_call_activated', 'fake_call_completed'];
const CASE_STATUSES = ['new', 'pending', 'in_progress', 'resolved'];
const PRIORITIES = ['urgent', 'high', 'normal'];

export async function createEmergencyCase(req, res) {
  const data = validate(req.body, {
    consent: { type: 'bool', required: true },
    country_id: { type: 'id', required: true },
    demo: { type: 'bool' },
  });
  if (!data.consent) throw invalid({ consent: 'required' });
  if (data.demo && !env.demoMode) throw new HttpError(403, 'demo_disabled');
  const contactCondition = env.production
    ? 'emergency_number IS NOT NULL AND emergency_verified_at IS NOT NULL'
    : '((emergency_number IS NOT NULL AND emergency_verified_at IS NOT NULL) OR sos_contact_number IS NOT NULL)';
  const [country] = await db.query(
    `SELECT id, sos_contact_number FROM countries WHERE id = ? AND status = 'active'${data.demo ? '' : ` AND ${contactCondition}`}`,
    [data.country_id],
  );
  if (!country) throw new HttpError(409, 'emergency_number_unverified');

  const id = await EmergencyCases.create(country.id, data.demo || (!env.production && !!country.sos_contact_number), data.demo ? 'not_opened' : 'dialer_opened');
  res.status(201).json({ data: { id, status: 'new' } });
}

export async function listEmergencyCases(req, res) {
  res.json({ data: await EmergencyCases.list(req.query.lang || 'sq') });
}

export async function updateEmergencyCase(req, res) {
  const id = parseId(req.params.id);
  const current = await EmergencyCases.find(id);
  if (!current) throw notFound();
  const data = validate(req.body, {
    status: { type: 'enum', values: CASE_STATUSES },
    priority: { type: 'enum', values: PRIORITIES },
    assigned_organization_id: { type: 'id' },
  }, { partial: true });
  if (!Object.keys(data).length) throw invalid({ body: 'empty' });

  const status = data.status ?? current.status;
  const priority = data.priority ?? current.priority;
  const assignedOrganizationId = Object.hasOwn(data, 'assigned_organization_id')
    ? data.assigned_organization_id
    : current.assigned_organization_id;
  if (assignedOrganizationId !== null) {
    const [organization] = await db.query(
      `SELECT id FROM organizations WHERE id = ? AND country_id = ?
       AND status = 'verified' AND is_published = 1`,
      [assignedOrganizationId, current.country_id],
    );
    if (!organization) throw new HttpError(409, 'institution_not_verified');
  }
  await EmergencyCases.update(id, { status, priority, assignedOrganizationId });
  await Activity.log(req.admin.id, 'manage_emergency_case', 'emergency_case', id);
  res.json({ ok: true });
}

export async function createUserActivity(req, res) {
  const data = validate(req.body, {
    consent: { type: 'bool', required: true },
    event_type: { type: 'enum', values: EVENT_TYPES, required: true },
    country_id: { type: 'id' },
  });
  if (!data.consent) throw invalid({ consent: 'required' });
  if (data.country_id && !(await db.query("SELECT id FROM countries WHERE id = ? AND status = 'active'", [data.country_id])).length) {
    throw invalid({ country_id: 'invalid' });
  }
  const id = await UserActivity.create(data.event_type, data.country_id);
  res.status(201).json({ data: { id } });
}

export async function getActivityAnalytics(req, res) {
  res.json({ data: await UserActivity.analytics(req.query.lang || 'sq') });
}

const recentLocations = "created_at >= UTC_TIMESTAMP() - INTERVAL 1 DAY";

export async function createSharedLocation(req, res) {
  const { consent, lat, lng } = req.body || {};
  if (consent !== true) throw invalid({ consent: 'required' });
  if (!Number.isFinite(lat) || Math.abs(lat) > 90 || !Number.isFinite(lng) || Math.abs(lng) > 180) {
    throw invalid({ location: 'invalid' });
  }
  await db.query("DELETE FROM shared_locations WHERE created_at < UTC_TIMESTAMP() - INTERVAL 1 DAY");
  const result = await db.query('INSERT INTO shared_locations (latitude, longitude) VALUES (?, ?)', [lat, lng]);
  res.status(201).json({ data: { id: Number(result.insertId) } });
}

export async function listSharedLocations(_req, res) {
  await db.query("DELETE FROM shared_locations WHERE created_at < UTC_TIMESTAMP() - INTERVAL 1 DAY");
  const rows = await db.query(`SELECT id, latitude, longitude, created_at FROM shared_locations WHERE ${recentLocations} ORDER BY created_at DESC, id DESC LIMIT 200`);
  res.json({ data: rows });
}
