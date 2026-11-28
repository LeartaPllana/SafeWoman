import { db } from '../config/db.js';
import { Services, presentServices } from '../models/serviceModel.js';
import { Translations } from '../models/translationModel.js';
import { Reviews } from '../models/reviewModel.js';
import { Activity } from '../models/adminModel.js';
import { readTranslations } from './organizationController.js';
import { notFound, invalid } from '../utils/errors.js';
import { validate, parseId } from '../utils/validate.js';

const RULES = {
  organization_id: { type: 'id', required: true },
  category_id: { type: 'id', required: true },
  status: { type: 'enum', values: ['draft', 'published'], required: true },
};

export async function list(req, res) {
  const admin = !!req.admin;
  const organizationId = req.query.organization ? parseId(req.query.organization) : null;
  const rows = await Services.list({ admin, organizationId });
  res.json({ data: await presentServices(rows, { admin, lang: req.query.lang }) });
}

// Services are public content of an organization, so changing one requires re-verification.
export async function create(req, res) {
  const data = validate(req.body, RULES);
  const translations = readTranslations('service', req.body.translations);
  if (!translations.length) throw invalid({ translations: 'required' });
  if (!(await Reviews.find('organization', data.organization_id))) throw invalid({ organization_id: 'invalid' });
  const result = await db.transaction(async (conn) => {
    const id = await Services.insert(conn, data);
    for (const [lang, v] of translations) await Translations.upsert('service', id, lang, v, conn);
    const reverify = await Reviews.invalidate('organization', data.organization_id, req.admin.id, conn);
    return { id, requires_reverification: reverify };
  });
  await Activity.log(req.admin.id, 'create', 'service', result.id);
  res.status(201).json({ data: result });
}

export async function update(req, res) {
  const id = parseId(req.params.id);
  const before = await Services.findById(id);
  if (!before) throw notFound();
  const data = validate(req.body, RULES);
  const translations = readTranslations('service', req.body.translations);
  if (!(await Reviews.find('organization', data.organization_id))) throw invalid({ organization_id: 'invalid' });
  const reverify = await db.transaction(async (conn) => {
    await Services.update(conn, id, data);
    for (const [lang, v] of translations) await Translations.upsert('service', id, lang, v, conn);
    let changed = await Reviews.invalidate('organization', data.organization_id, req.admin.id, conn);
    if (before.organization_id !== data.organization_id) {
      changed = (await Reviews.invalidate('organization', before.organization_id, req.admin.id, conn)) || changed;
    }
    return changed;
  });
  await Activity.log(req.admin.id, 'update', 'service', id);
  res.json({ data: { id, requires_reverification: reverify } });
}

export async function remove(req, res) {
  const id = parseId(req.params.id);
  const before = await Services.findById(id);
  if (!before) throw notFound();
  // Removing information also changes what was reviewed.
  const reverify = await db.transaction(async (conn) => {
    await Services.remove(conn, id);
    return Reviews.invalidate('organization', before.organization_id, req.admin.id, conn);
  });
  await Activity.log(req.admin.id, 'delete', 'service', id);
  res.json({ data: { requires_reverification: reverify } });
}
