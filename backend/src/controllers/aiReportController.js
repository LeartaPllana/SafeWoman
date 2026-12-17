import { db } from '../config/db.js';
import { env } from '../config/env.js';
import { HttpError, invalid, notFound } from '../utils/errors.js';
import { parseId, validate } from '../utils/validate.js';

import { readMessages } from './safetyAssistantController.js';
import { summarizeSafetyReport } from '../services/safetyAssistantService.js';

const CATEGORIES = ['domestic_violence', 'physical_assault', 'sexual_harassment', 'stalking', 'online_harassment', 'threats', 'unsafe_public_situation', 'emergency_situation', 'other'];
const PRIORITIES = ['urgent', 'high', 'normal'];
const STATUSES = ['new', 'pending', 'in_progress', 'resolved'];
const REPORTER_TYPES = ['anonymous', 'identified'];

export async function create(req, res) {
  const demo = req.body?.demo === true;
  if (demo && !env.demoMode) throw new HttpError(403, 'demo_disabled');
  const classify = !demo && req.body?.messages !== undefined;
  const d = validate(req.body, {
    consent: { type: 'bool', required: true },
    category: { type: 'enum', values: CATEGORIES, required: !classify && !demo },
    summary: { type: 'string', max: 1800, required: !classify && !demo },
    country_id: { type: 'id' },
    priority: { type: 'enum', values: PRIORITIES, required: !classify && !demo },
    reporter_type: { type: 'enum', values: REPORTER_TYPES, required: true },
    contact_name: { type: 'string', max: 120 },
    contact_email: { type: 'email' },
    contact_phone: { type: 'phone' },
  });
  if (d.consent !== true) throw invalid({ consent: 'required' });
  if (demo) Object.assign(d, { summary: 'DEMO: Simulated Safety Assistant report.', category: 'other', priority: 'normal', reporter_type: 'anonymous' });
  d.summary = d.summary?.trim();
  if (!classify && !d.summary) throw invalid({ summary: 'required' });
  if (d.reporter_type === 'identified' && !d.contact_name && !d.contact_email && !d.contact_phone) {
    throw invalid({ contact_name: 'contact_required' });
  }
  if (d.country_id) {
    const [country] = await db.query("SELECT id FROM countries WHERE id = ? AND status = 'active'", [d.country_id]);
    if (!country) throw invalid({ country_id: 'invalid' });
  }
  if (classify) {
    if (env.groqApiKey && req.body.provider_consent !== true) throw new HttpError(403, 'ai_consent_required');
    const messages = readMessages(req.body).filter(({ role }) => role === 'user');
    if (!messages.length) throw invalid({ messages: 'invalid' });
    Object.assign(d, await summarizeSafetyReport({ messages, lang: req.body.lang }));
  }
  const anonymous = d.reporter_type === 'anonymous';
  const result = await db.query(
    `INSERT INTO ai_safety_reports
       (category, summary, country_id, priority, reporter_type, contact_name, contact_email, contact_phone, consent_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`,
    [d.category, d.summary, d.country_id, d.priority, d.reporter_type,
      anonymous ? null : d.contact_name, anonymous ? null : d.contact_email, anonymous ? null : d.contact_phone],
  );
  res.status(201).json({ data: { id: Number(result.insertId), status: 'new', created_at: new Date().toISOString() } });
}

export async function list(req, res) {
  const { status = '', category = '', priority = '' } = req.query;
  if (status && !STATUSES.includes(status)) throw invalid({ status: 'invalid' });
  if (category && !CATEGORIES.includes(category)) throw invalid({ category: 'invalid' });
  if (priority && !PRIORITIES.includes(priority)) throw invalid({ priority: 'invalid' });
  const where = [];
  const params = [];
  if (status) { where.push('r.status = ?'); params.push(status); }
  if (category) { where.push('r.category = ?'); params.push(category); }
  if (priority) { where.push('r.priority = ?'); params.push(priority); }
  const filter = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const [items, totals] = await Promise.all([
    db.query(
      `SELECT r.id, r.created_at, r.category, r.summary, r.country_id, COALESCE(ct.name, c.code) AS country_name,
              c.code AS country_code, r.priority, r.status, r.reporter_type, r.contact_name, r.contact_email,
              r.contact_phone, r.consent_at
       FROM ai_safety_reports r LEFT JOIN countries c ON c.id = r.country_id
       LEFT JOIN country_translations ct ON ct.country_id = c.id AND ct.lang = ?
       ${filter} ORDER BY r.created_at DESC LIMIT 250`,
      [req.query.lang || 'en', ...params],
    ),
    db.query(`SELECT COUNT(*) AS total,
        SUM(status = 'new') AS new_count, SUM(status = 'pending') AS pending_count,
        SUM(status = 'in_progress') AS in_progress_count, SUM(status = 'resolved') AS resolved_count
       FROM ai_safety_reports`),
  ]);
  res.json({ data: { items, totals: totals[0] } });
}

export async function get(req, res) {
  const id = parseId(req.params.id);
  const [report] = await db.query(
    `SELECT r.id, r.created_at, r.updated_at, r.category, r.summary, r.country_id,
            COALESCE(ct.name, c.code) AS country_name, c.code AS country_code, r.priority, r.status,
            r.reporter_type, r.contact_name, r.contact_email, r.contact_phone, r.consent_at
     FROM ai_safety_reports r LEFT JOIN countries c ON c.id = r.country_id
     LEFT JOIN country_translations ct ON ct.country_id = c.id AND ct.lang = ? WHERE r.id = ?`,
    [req.query.lang || 'en', id],
  );
  if (!report) throw notFound();
  res.json({ data: report });
}

export async function updateStatus(req, res) {
  const id = parseId(req.params.id);
  const { status } = validate(req.body, { status: { type: 'enum', values: STATUSES, required: true } });
  const result = await db.query('UPDATE ai_safety_reports SET status = ? WHERE id = ?', [status, id]);
  if (!result.affectedRows) throw new HttpError(404, 'not_found');
  res.json({ data: { id, status } });
}
