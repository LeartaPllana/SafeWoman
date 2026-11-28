import { db } from '../config/db.js';
import { Reviews } from '../models/reviewModel.js';
import { Translations } from '../models/translationModel.js';
import { Activity } from '../models/adminModel.js';
import { HttpError, notFound, invalid } from '../utils/errors.js';
import { validate, parseId } from '../utils/validate.js';

const TYPE = { type: 'enum', values: ['organization', 'resource'], required: true };
const intervalDays = async () => {
  const [row] = await db.query("SELECT setting_value FROM app_settings WHERE setting_key = 'review_interval_days'");
  return Number(row?.setting_value) || 180;
};

export async function list(_req, res) {
  const days = await intervalDays();
  const cutoff = new Date(Date.now() - days * 86400000).toISOString().slice(0, 19).replace('T', ' ');
  const due = "status IN ('pending','needs_review') OR (status = 'verified' AND last_reviewed_at < ?)";
  const organizations = await db.query(`SELECT id, name, status, is_published, last_reviewed_at FROM organizations WHERE ${due} ORDER BY name`, [cutoff]);
  const resources = await db.query(`SELECT id, status, is_published, last_reviewed_at FROM safety_resources WHERE ${due} ORDER BY id`, [cutoff]);
  const tr = await Translations.forParents('resource', resources.map((r) => r.id));
  res.json({
    data: {
      review_interval_days: days,
      queue: [
        ...organizations.map((o) => ({ ...o, type: 'organization' })),
        ...resources.map((r) => ({ ...r, type: 'resource', name: tr.get(r.id)[0]?.title || `#${r.id}` })),
      ],
      logs: await Reviews.logs(),
    },
  });
}

/** Change a verification status. Verifying requires a source and a written review note. */
export async function create(req, res) {
  const d = validate(req.body, {
    type: TYPE,
    id: { type: 'id', required: true },
    status: { type: 'enum', values: ['pending', 'verified', 'needs_review', 'archived'], required: true },
    notes: { type: 'string', max: 3000 },
  });
  const row = await Reviews.find(d.type, d.id);
  if (!row) throw notFound();
  if (d.status === 'verified') {
    if (!d.notes) throw invalid({ notes: 'required' });
    if (!row.source_url) throw new HttpError(409, 'source_required');
    if (d.type === 'organization' && !row.phone && !row.website && !row.email && !row.address) {
      throw new HttpError(409, 'contact_required');
    }
    if (d.type === 'resource') {
      const tr = (await Translations.forParents('resource', [d.id])).get(d.id);
      if (!tr.length) throw new HttpError(409, 'content_required');
    }
  }
  const logId = await Reviews.setStatus(d.type, d.id, req.admin.id, row.status, d.status, d.notes);
  await Activity.log(req.admin.id, `status_${d.status}`, d.type, d.id);
  res.status(201).json({ data: { id: logId, status: d.status } });
}

export async function updateNote(req, res) {
  const { notes } = validate(req.body, { notes: { type: 'string', max: 3000, required: true } });
  const id = parseId(req.params.id);
  const result = await Reviews.updateNotes(id, notes);
  if (!result.affectedRows) throw notFound();
  await Activity.log(req.admin.id, 'edit_review_note', 'verification_log', id);
  res.json({ ok: true });
}

export async function publish(req, res) {
  const d = validate(req.body, { type: TYPE, id: { type: 'id', required: true }, published: { type: 'bool', required: true } });
  const row = await Reviews.find(d.type, d.id);
  if (!row) throw notFound();
  if (d.published && row.status !== 'verified') throw new HttpError(409, 'not_verified');
  await Reviews.setPublished(d.type, d.id, d.published);
  await Activity.log(req.admin.id, d.published ? 'publish' : 'unpublish', d.type, d.id);
  res.json({ ok: true });
}
