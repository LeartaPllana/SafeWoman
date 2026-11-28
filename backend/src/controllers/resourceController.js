import { db } from '../config/db.js';
import { Resources } from '../models/resourceModel.js';
import { Translations } from '../models/translationModel.js';
import { Reviews } from '../models/reviewModel.js';
import { Activity } from '../models/adminModel.js';
import { readTranslations } from './organizationController.js';
import { notFound, invalid } from '../utils/errors.js';
import { validate, parseId } from '../utils/validate.js';
import { pickLang } from '../utils/visibility.js';

const RULES = {
  category_id: { type: 'id', required: true },
  country_id: { type: 'id' },
  source_url: { type: 'url' },
  internal_notes: { type: 'string', max: 5000 },
};

async function present(rows, { admin, lang }) {
  const tr = await Translations.forParents('resource', rows.map((r) => r.id));
  return rows.map((r) => {
    const t = pickLang(tr.get(r.id), lang);
    const base = admin ? { ...r, is_published: !!r.is_published } : {
      id: r.id, category_id: r.category_id, country_id: r.country_id, source_url: r.source_url,
      status: r.status, verified_at: r.verified_at,
    };
    return { ...base, title: t?.title || null, body: t?.body || null, content_lang: t?.lang || null,
      ...(admin ? { translations: Object.fromEntries(tr.get(r.id).map((x) => [x.lang, x])) } : {}) };
  });
}

export async function list(req, res) {
  const admin = !!req.admin;
  const rows = await Resources.list({
    admin,
    countryId: req.query.country ? parseId(req.query.country) : null,
    categoryId: req.query.category ? parseId(req.query.category) : null,
  });
  res.json({ data: await present(rows, { admin, lang: req.query.lang }) });
}

export async function get(req, res) {
  const admin = !!req.admin;
  const rows = await Resources.list({ admin, id: parseId(req.params.id) });
  if (!rows.length) throw notFound();
  res.json({ data: (await present(rows, { admin, lang: req.query.lang }))[0] });
}

export async function create(req, res) {
  const data = validate(req.body, RULES);
  const translations = readTranslations('resource', req.body.translations);
  if (!translations.length) throw invalid({ translations: 'required' });
  const id = await db.transaction(async (conn) => {
    const newId = await Resources.insert(conn, data);
    for (const [lang, v] of translations) await Translations.upsert('resource', newId, lang, v, conn);
    return newId;
  });
  await Activity.log(req.admin.id, 'create', 'resource', id);
  res.status(201).json({ data: { id } });
}

export async function update(req, res) {
  const id = parseId(req.params.id);
  const before = await Reviews.find('resource', id);
  if (!before) throw notFound();
  const data = validate(req.body, RULES);
  const translations = readTranslations('resource', req.body.translations);
  const oldTr = (await Translations.forParents('resource', [id])).get(id);
  const publicChanged =
    ['category_id', 'country_id', 'source_url'].some((f) => (data[f] ?? null) !== (before[f] ?? null)) ||
    translations.some(([lang, v]) => Object.keys(v).some((k) => (v[k] ?? null) !== (oldTr.find((t) => t.lang === lang)?.[k] ?? null)));
  const reverify = await db.transaction(async (conn) => {
    await Resources.update(conn, id, data);
    for (const [lang, v] of translations) await Translations.upsert('resource', id, lang, v, conn);
    return publicChanged ? Reviews.invalidate('resource', id, req.admin.id, conn) : false;
  });
  await Activity.log(req.admin.id, 'update', 'resource', id);
  res.json({ data: { id, requires_reverification: reverify } });
}

export async function archive(req, res) {
  const id = parseId(req.params.id);
  const row = await Reviews.find('resource', id);
  if (!row) throw notFound();
  await Reviews.setStatus('resource', id, req.admin.id, row.status, 'archived', 'Archived by administrator.');
  await Activity.log(req.admin.id, 'archive', 'resource', id);
  res.json({ ok: true });
}
