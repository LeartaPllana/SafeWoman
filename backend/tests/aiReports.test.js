import test from 'node:test';
import assert from 'node:assert/strict';
import { db } from '../src/config/db.js';
import { create } from '../src/controllers/aiReportController.js';

test('AI report submission requires separate explicit consent', async () => {
  const originalQuery = db.query;
  let queried = false;
  db.query = async () => { queried = true; throw new Error('must not write'); };
  try {
    await assert.rejects(create({ body: { consent: false } }, {}), (error) => error.status === 422);
    assert.equal(queried, false);
  } finally { db.query = originalQuery; }
});

test('anonymous AI report stores only reviewed fields and no contact details', async () => {
  const originalQuery = db.query;
  let insert;
  db.query = async (sql, params) => {
    assert.match(sql, /INSERT INTO ai_safety_reports/);
    insert = params;
    return { insertId: 52 };
  };
  const res = { status(code) { this.code = code; return this; }, json(body) { this.body = body; } };
  try {
    await create({ body: {
      consent: true,
      category: 'stalking',
      summary: 'The user reports being followed near work.',
      country_id: null,
      priority: 'high',
      reporter_type: 'anonymous',
      contact_name: 'must not persist', contact_email: 'private@example.test', contact_phone: '+1234567890',
    } }, res);
    assert.equal(res.code, 201);
    assert.equal(res.body.data.id, 52);
    assert.deepEqual(insert.slice(5), [null, null, null]);
    assert.equal(insert[1], 'The user reports being followed near work.');
  } finally { db.query = originalQuery; }
});

test('identified reports require at least one voluntarily shared contact', async () => {
  await assert.rejects(create({ body: {
    consent: true, category: 'other', summary: 'A reviewed report summary.',
    country_id: null, priority: 'normal', reporter_type: 'identified',
  } }, {}), (error) => error.status === 422 && error.fields.contact_name === 'contact_required');
});
