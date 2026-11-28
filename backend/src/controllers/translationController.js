import { db } from '../config/db.js';
import { Translations, TRANSLATABLE } from '../models/translationModel.js';
import { Reviews } from '../models/reviewModel.js';
import { Activity } from '../models/adminModel.js';
import { notFound, invalid } from '../utils/errors.js';
import { validate, parseId, UI_LANGS } from '../utils/validate.js';

const ENTITY = { type: 'enum', values: Object.keys(TRANSLATABLE), required: true };

const LABEL_SQL = {
  organization: 'SELECT id, name AS label FROM organizations ORDER BY name',
  service: 'SELECT s.id, o.name AS label FROM support_services s JOIN organizations o ON o.id = s.organization_id ORDER BY o.name, s.id',
  resource: "SELECT id, '' AS label FROM safety_resources ORDER BY id",
  category: 'SELECT id, slug AS label FROM categories ORDER BY sort_order',
  country: 'SELECT id, code AS label FROM countries ORDER BY id',
};

export async function list(req, res) {
  const entity = req.query.entity || 'organization';
  if (!TRANSLATABLE[entity]) throw invalid({ entity: 'invalid' });
  const parents = await db.query(LABEL_SQL[entity]);
  const tr = await Translations.forParents(entity, parents.map((p) => p.id));
  res.json({
    data: {
      entity,
      languages: UI_LANGS,
      fields: TRANSLATABLE[entity].fields,
      items: parents.map((p) => {
        const rows = tr.get(p.id);
        const title = rows[0]?.title || rows[0]?.name;
        return {
          entity_id: p.id,
          label: [p.label, entity !== 'organization' ? title : null].filter(Boolean).join(' — ') || `#${p.id}`,
          translations: Object.fromEntries(rows.map((r) => [r.lang, r])),
          missing: UI_LANGS.filter((l) => !rows.some((r) => r.lang === l)),
        };
      }),
    },
  });
}

// Changing translated public text sends verified content back to review.
async function afterChange(entity, entityId, adminId) {
  if (entity === 'organization' || entity === 'resource') return Reviews.invalidate(entity, entityId, adminId);
  if (entity === 'service') {
    const [s] = await db.query('SELECT organization_id FROM support_services WHERE id = ?', [entityId]);
    return Reviews.invalidate('organization', s.organization_id, adminId);
  }
  return false;
}

async function save(req, res, entity, entityId, lang, status) {
  const values = validate(req.body.values, TRANSLATABLE[entity].fields);
  const old = (await Translations.forParents(entity, [entityId])).get(entityId).find((t) => t.lang === lang);
  const changed = !old || Object.keys(values).some((k) => (values[k] ?? null) !== (old[k] ?? null));
  const id = await Translations.upsert(entity, entityId, lang, values);
  const reverify = changed ? await afterChange(entity, entityId, req.admin.id) : false;
  await Activity.log(req.admin.id, 'translate', entity, entityId);
  res.status(status).json({ data: { id, requires_reverification: reverify } });
}

export async function create(req, res) {
  const d = validate(req.body, { entity: ENTITY, entity_id: { type: 'id', required: true }, lang: { type: 'enum', values: UI_LANGS, required: true } });
  if (!(await Translations.parentExists(d.entity, d.entity_id))) throw notFound();
  await save(req, res, d.entity, d.entity_id, d.lang, 201);
}

export async function update(req, res) {
  const { entity } = validate(req.body, { entity: ENTITY });
  const row = await Translations.findById(entity, parseId(req.params.id));
  if (!row) throw notFound();
  await save(req, res, entity, row.parent_id, row.lang, 200);
}
