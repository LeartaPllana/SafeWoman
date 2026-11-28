import { db } from '../config/db.js';
import { Organizations, ORG_FIELDS } from '../models/organizationModel.js';
import { Translations, TRANSLATABLE } from '../models/translationModel.js';
import { Reviews } from '../models/reviewModel.js';
import { Activity } from '../models/adminModel.js';
import { Services, presentServices } from '../models/serviceModel.js';
import { notFound, invalid } from '../utils/errors.js';
import { validate, parseId, UI_LANGS } from '../utils/validate.js';
import { pickLang } from '../utils/visibility.js';

const RULES = {
  country_id: { type: 'id', required: true },
  name: { type: 'string', max: 200, required: true },
  phone: { type: 'phone' },
  email: { type: 'email' },
  website: { type: 'url' },
  address: { type: 'string', max: 300 },
  source_url: { type: 'url' },
  internal_notes: { type: 'string', max: 5000 },
  category_ids: { type: 'idList' },
  language_codes: { type: 'codeList' },
};
const PUBLIC_FIELDS = ['id', 'country_id', 'country_code', 'name', 'phone', 'email', 'website', 'address', 'status', 'verified_at', 'last_reviewed_at'];

export function readTranslations(entity, input) {
  if (input === undefined) return [];
  if (typeof input !== 'object' || input === null) throw invalid({ translations: 'invalid' });
  return Object.entries(input).map(([lang, values]) => {
    if (!UI_LANGS.includes(lang)) throw invalid({ translations: 'invalid_language' });
    return [lang, validate(values, TRANSLATABLE[entity].fields)];
  });
}

async function present(rows, { admin, lang }) {
  const ids = rows.map((r) => r.id);
  const [{ cats, langs }, tr] = await Promise.all([Organizations.links(ids), Translations.forParents('organization', ids)]);
  return rows.map((row) => {
    const base = admin ? { ...row, is_published: !!row.is_published }
      : Object.fromEntries(PUBLIC_FIELDS.map((f) => [f, row[f]]));
    const t = pickLang(tr.get(row.id), lang);
    return {
      ...base,
      category_ids: cats.get(row.id),
      language_codes: langs.get(row.id),
      description: t?.description || null,
      access_instructions: t?.access_instructions || null,
      opening_hours: t?.opening_hours || null,
      content_lang: t?.lang || null,
      ...(admin ? { translations: Object.fromEntries(tr.get(row.id).map((x) => [x.lang, x])) } : {}),
    };
  });
}

const optionalId = (v) => (v ? parseId(v) : null);

export async function list(req, res) {
  const admin = !!req.admin;
  const rows = await Organizations.list({
    admin,
    countryId: optionalId(req.query.country),
    categoryId: optionalId(req.query.category),
    status: typeof req.query.status === 'string' ? req.query.status : null,
    search: typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 100) : '',
  });
  res.json({ data: await present(rows, { admin, lang: req.query.lang }) });
}

export async function get(req, res) {
  const admin = !!req.admin;
  const row = await Organizations.findById(parseId(req.params.id), { admin });
  if (!row) throw notFound();
  const [org] = await present([row], { admin, lang: req.query.lang });
  const services = await Services.list({ admin, organizationId: row.id });
  res.json({ data: { ...org, services: await presentServices(services, { admin, lang: req.query.lang }) } });
}

export async function create(req, res) {
  const data = validate(req.body, RULES);
  const translations = readTranslations('organization', req.body.translations);
  const id = await db.transaction(async (conn) => {
    const newId = await Organizations.insert(conn, data);
    await Organizations.setCategories(conn, newId, data.category_ids || []);
    await Organizations.setLanguages(conn, newId, data.language_codes || []);
    for (const [lang, values] of translations) await Translations.upsert('organization', newId, lang, values, conn);
    return newId;
  });
  await Activity.log(req.admin.id, 'create', 'organization', id);
  res.status(201).json({ data: { id } });
}

export async function update(req, res) {
  const id = parseId(req.params.id);
  const before = await Organizations.findById(id, { admin: true });
  if (!before) throw notFound();
  const data = validate(req.body, RULES, { partial: true });
  if (('name' in data && !data.name) || ('country_id' in data && !data.country_id)) throw invalid({ name: 'required' });
  const translations = readTranslations('organization', req.body.translations);

  const { cats, langs } = await Organizations.links([id]);
  const oldTr = (await Translations.forParents('organization', [id])).get(id);
  const sameList = (a, b) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());
  const publicChanged =
    ORG_FIELDS.some((f) => f !== 'internal_notes' && f in data && (data[f] ?? null) !== (before[f] ?? null)) ||
    (data.category_ids !== undefined && !sameList(data.category_ids || [], cats.get(id))) ||
    (data.language_codes !== undefined && !sameList(data.language_codes || [], langs.get(id))) ||
    translations.some(([lang, v]) => Object.keys(v).some((k) => (v[k] ?? null) !== (oldTr.find((t) => t.lang === lang)?.[k] ?? null)));

  const reverify = await db.transaction(async (conn) => {
    await Organizations.update(conn, id, data);
    if (data.category_ids !== undefined) await Organizations.setCategories(conn, id, data.category_ids || []);
    if (data.language_codes !== undefined) await Organizations.setLanguages(conn, id, data.language_codes || []);
    for (const [lang, values] of translations) await Translations.upsert('organization', id, lang, values, conn);
    return publicChanged ? Reviews.invalidate('organization', id, req.admin.id, conn) : false;
  });
  await Activity.log(req.admin.id, 'update', 'organization', id);
  res.json({ data: { id, requires_reverification: reverify } });
}

/** DELETE archives: history is kept and the record disappears from the public app. */
export async function archive(req, res) {
  const id = parseId(req.params.id);
  const row = await Reviews.find('organization', id);
  if (!row) throw notFound();
  await Reviews.setStatus('organization', id, req.admin.id, row.status, 'archived', 'Archived by administrator.');
  await Activity.log(req.admin.id, 'archive', 'organization', id);
  res.json({ ok: true });
}
