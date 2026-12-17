import { DemoSessions } from '../models/demoModel.js';
import { DEMO_COOKIE, readDemoToken } from '../middleware/auth.js';
import { env } from '../config/env.js';
import { HttpError } from '../utils/errors.js';
import { VERIFIED_HELPLINES, VERIFIED_EMERGENCY_CONTACTS } from '../data/helplines.js';

const cookie = () => ({ httpOnly: true, sameSite: 'strict', secure: env.production, path: '/api' });
const requireDemo = async (req) => {
  const session = await DemoSessions.find(readDemoToken(req));
  if (!session) throw new HttpError(401, 'demo_session_expired');
  return session;
};

export async function start(req, res) {
  const maxAge = 60 * 60 * 1000;
  const token = await DemoSessions.create(Date.now() + maxAge);
  for (const helpline of VERIFIED_HELPLINES) await DemoSessions.record(token, { type: 'organization', ...helpline, status: 'verified', verifiedOn: '17 December 2026', realResource: true });
  for (const contact of VERIFIED_EMERGENCY_CONTACTS) await DemoSessions.record(token, { type: 'organization', ...contact, status: 'verified', verifiedOn: '17 December 2026', realResource: true, category: 'emergency' });
  await DemoSessions.record(token, { type: 'emergency', status: 'new', priority: 'normal', details: 'Fictional demo SOS case' });
  await DemoSessions.record(token, { type: 'ai_report', status: 'pending', summary: 'Fictional demo AI safety report' });
  await DemoSessions.record(token, { type: 'community_post', status: 'pending', title: 'Fictional demo community post', body: 'Demo content only.' });
  await DemoSessions.record(token, { type: 'location', latitude: 42.66, longitude: 21.16 });
  res.cookie(DEMO_COOKIE, token, { ...cookie(), maxAge });
  res.json({ demo: { id: token.slice(0, 12), expiresAt: Date.now() + maxAge } });
}

export async function me(req, res) {
  const session = await requireDemo(req);
  res.json({ demo: session });
}

export async function reset(req, res) {
  const session = await requireDemo(req);
  await DemoSessions.reset(readDemoToken(req));
  res.json({ ok: true });
}

export async function logout(req, res) {
  await DemoSessions.remove(readDemoToken(req));
  res.clearCookie(DEMO_COOKIE, cookie());
  res.json({ ok: true });
}

export async function stats(req, res) {
  const session = await requireDemo(req);
  const seed = Number.parseInt(session.id.slice(0, 6), 16) || 1;
  const events = await DemoSessions.events(readDemoToken(req));
  const count = (type) => events.filter((event) => event.type === type).length;
  res.json({ data: {
    total_organizations: Math.max(0, events.filter((event) => event.type === 'organization').length), verified_organizations: events.filter((event) => event.type === 'organization').length, pending_organizations: 0,
    published_services: 0, available_countries: 6, requiring_review: count('ai_report') + count('emergency'),
    by_status: [{ status: 'verified', n: events.filter((event) => event.type === 'organization').length }, { status: 'pending', n: events.length }],
    activity: [{ id: seed, admin_name: 'Demo Tester', action: 'demo_session_started', entity_type: 'demo', entity_id: session.id, created_at: new Date().toISOString() }, ...events.map((event) => ({ ...event, admin_name: 'Demo Tester', action: `demo_${event.type}`, entity_type: event.type }))],
  } });
}

export async function sections(req, res) {
  const session = await requireDemo(req);
  const seed = session.id.slice(0, 6);
  const token = readDemoToken(req);
  let events = await DemoSessions.events(token);
  const existingOrganizations = new Set(events.filter((event) => event.type === 'organization').map((event) => event.name));
  for (const contact of [...VERIFIED_HELPLINES, ...VERIFIED_EMERGENCY_CONTACTS]) {
    if (!existingOrganizations.has(contact.name)) {
      await DemoSessions.record(token, { type: 'organization', ...contact, status: 'verified', verifiedOn: '17 December 2026', realResource: true, ...(VERIFIED_EMERGENCY_CONTACTS.includes(contact) ? { category: 'emergency' } : {}) });
    }
  }
  events = await DemoSessions.events(token);
  const recorded = (type) => events.filter((event) => event.type === type);
  res.json({ data: {
    aiReports: recorded('ai_report'),
    emergencyCases: recorded('emergency'),
    community: recorded('community_post'),
    sharedLocations: recorded('location'),
    organizations: recorded('organization'),
  } });
}

export async function communityAction(req, res) {
  await requireDemo(req);
  const token = readDemoToken(req);
  const id = String(req.params.id || '');
  if (req.body?.action === 'delete') await DemoSessions.deleteEvent(token, id);
  else if (['pending', 'verified'].includes(req.body?.action)) await DemoSessions.updateEvent(token, id, { status: req.body.action });
  else throw new HttpError(400, 'invalid_demo_action');
  res.json({ ok: true });
}

export async function captureDemo(req, res, next) {
  const token = readDemoToken(req);
  const session = await DemoSessions.find(token);
  if (!session) return next();
  const type = req.path.includes('shared-locations') ? 'location'
    : req.path.includes('emergency-cases') ? 'emergency'
      : req.path.includes('ai/reports') ? 'ai_report' : 'community_post';
  await DemoSessions.record(token, { type, ...req.body, summary: type === 'ai_report' ? 'Fictional demo AI report' : undefined, details: type === 'emergency' ? 'Fictional demo SOS case' : undefined });
  return res.status(201).json({ data: { demo: true, status: 'pending' } });
}
