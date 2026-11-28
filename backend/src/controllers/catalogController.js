// Countries, categories, languages.
import { db } from '../config/db.js';
import { Translations } from '../models/translationModel.js';
import { Activity } from '../models/adminModel.js';
import { readTranslations } from './organizationController.js';
import { HttpError, notFound, invalid } from '../utils/errors.js';
import { validate, parseId } from '../utils/validate.js';
import { pickLang, publicWhere } from '../utils/visibility.js';
import { env } from '../config/env.js';

async function withNames(entity, rows, lang, admin) {
  const tr = await Translations.forParents(entity, rows.map((r) => r.id));
  return rows.map((r) => {
    const translations = tr.get(r.id) || [];
    const englishName = lang === 'en'
      ? (entity === 'country' ? new Intl.DisplayNames(['en'], { type: 'region' }).of(r.code) : r.slug?.replace(/[_-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()))
      : null;
    return {
    ...r, name: translations.find((item) => item.lang === lang)?.name || englishName || pickLang(translations, lang)?.name || r.code || r.slug,
    ...(admin ? { translations: Object.fromEntries(translations.map((x) => [x.lang, x])) } : {}),
    };
  });
}

export async function listCountries(req, res) {
  const admin = !!req.admin;
  const rows = await db.query(`SELECT * FROM countries ${admin ? '' : "WHERE status = 'active'"} ORDER BY id`);
  const shaped = admin ? rows : rows.map((r) => ({
    id: r.id, code: r.code,
    demo_contact_number: env.production ? null : r.sos_contact_number,
    // An unverified emergency number is never sent to the public app.
    emergency_number: r.emergency_verified_at ? r.emergency_number : null,
    emergency_verified_at: r.emergency_number ? r.emergency_verified_at : null,
  }));
  res.json({ data: await withNames('country', shaped, req.query.lang, admin) });
}

const COUNTRY_RULES = {
  code: { type: 'string', max: 2, required: true },
  sos_contact_number: { type: 'phone' },
  emergency_number: { type: 'phone' },
  emergency_source_url: { type: 'url' },
  status: { type: 'enum', values: ['active', 'inactive'], required: true },
};

function readCountry(body) {
  const d = validate(body, COUNTRY_RULES);
  d.code = d.code.toUpperCase();
  if (!/^[A-Z]{2}$/.test(d.code)) throw invalid({ code: 'invalid' });
  return d;
}

export async function createCountry(req, res) {
  const d = readCountry(req.body);
  const translations = readTranslations('country', req.body.translations);
  if (!translations.length) throw invalid({ translations: 'required' });
  const id = await db.transaction(async (conn) => {
    const r = await conn.query('INSERT INTO countries (code, sos_contact_number, emergency_number, emergency_source_url, status) VALUES (?, ?, ?, ?, ?)',
      [d.code, d.sos_contact_number, d.emergency_number, d.emergency_source_url, d.status]);
    for (const [lang, v] of translations) await Translations.upsert('country', r.insertId, lang, v, conn);
    return r.insertId;
  });
  await Activity.log(req.admin.id, 'create', 'country', id);
  res.status(201).json({ data: { id } });
}

export async function updateCountry(req, res) {
  const id = parseId(req.params.id);
  const [before] = await db.query('SELECT * FROM countries WHERE id = ?', [id]);
  if (!before) throw notFound();
  const d = readCountry(req.body);
  const sosContactNumber = Object.hasOwn(req.body, 'sos_contact_number') ? d.sos_contact_number : before.sos_contact_number;
  const translations = readTranslations('country', req.body.translations);
  const changed = (d.emergency_number ?? null) !== (before.emergency_number ?? null) ||
    (d.emergency_source_url ?? null) !== (before.emergency_source_url ?? null);
  await db.transaction(async (conn) => {
    await conn.query(
      `UPDATE countries SET code = ?, sos_contact_number = ?, emergency_number = ?, emergency_source_url = ?, status = ?, updated_at = CURRENT_TIMESTAMP
       ${changed ? ', emergency_verified_at = NULL, emergency_verified_by = NULL' : ''} WHERE id = ?`,
      [d.code, sosContactNumber, d.emergency_number, d.emergency_source_url, d.status, id]);
    for (const [lang, v] of translations) await Translations.upsert('country', id, lang, v, conn);
  });
  await Activity.log(req.admin.id, 'update', 'country', id);
  res.json({ data: { id, emergency_verification_cleared: changed && !!before.emergency_verified_at } });
}

export async function verifyEmergencyNumber(req, res) {
  const id = parseId(req.params.id);
  const [row] = await db.query('SELECT * FROM countries WHERE id = ?', [id]);
  if (!row) throw notFound();
  if (!row.emergency_number || !row.emergency_source_url) throw new HttpError(409, 'source_required');
  await db.query('UPDATE countries SET emergency_verified_at = CURRENT_TIMESTAMP, emergency_verified_by = ? WHERE id = ?', [req.admin.id, id]);
  await Activity.log(req.admin.id, 'verify_emergency_number', 'country', id);
  res.json({ ok: true });
}

export async function listCategories(req, res) {
  const admin = !!req.admin;
  const rows = await db.query(`SELECT id, slug, sort_order, status FROM categories ${admin ? '' : "WHERE status = 'active'"} ORDER BY sort_order, id`);
  res.json({ data: await withNames('category', rows, req.query.lang, admin) });
}

const CATEGORY_RULES = {
  slug: { type: 'string', max: 60, required: true },
  sort_order: { type: 'int', max: 10000, required: true },
  status: { type: 'enum', values: ['active', 'inactive'], required: true },
};

export async function saveCategory(req, res) {
  const id = req.params.id ? parseId(req.params.id) : null;
  const d = validate(req.body, CATEGORY_RULES);
  if (!/^[a-z0-9-]+$/.test(d.slug)) throw invalid({ slug: 'invalid' });
  const translations = readTranslations('category', req.body.translations);
  if (!id && !translations.length) throw invalid({ translations: 'required' });
  if (id && !(await db.query('SELECT id FROM categories WHERE id = ?', [id])).length) throw notFound();
  const savedId = await db.transaction(async (conn) => {
    let target = id;
    if (id) {
      await conn.query('UPDATE categories SET slug = ?, sort_order = ?, status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [d.slug, d.sort_order, d.status, id]);
    } else {
      target = (await conn.query('INSERT INTO categories (slug, sort_order, status) VALUES (?, ?, ?)', [d.slug, d.sort_order, d.status])).insertId;
    }
    for (const [lang, v] of translations) await Translations.upsert('category', target, lang, v, conn);
    return target;
  });
  await Activity.log(req.admin.id, id ? 'update' : 'create', 'category', savedId);
  res.status(id ? 200 : 201).json({ data: { id: savedId } });
}

export async function listLanguages(_req, res) {
  res.json({ data: await db.query('SELECT code, name, is_ui FROM languages ORDER BY is_ui DESC, name') });
}

export async function publicSummary(_req, res) {
  const [o] = await db.query(`SELECT COUNT(*) AS n FROM organizations o WHERE ${publicWhere('o')}`);
  res.json({ data: { published_organizations: Number(o.n) } });
}
