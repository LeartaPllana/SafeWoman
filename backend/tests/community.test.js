import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { db } from '../src/config/db.js';
import { communitySession, createPost, reportContent, adminPosts, sendChatMessage, listChatMessages } from '../src/controllers/communityController.js';

test('anonymous session cookie is random, HttpOnly, and only its hash is attached to the request', () => {
  const req = { headers: { cookie: '' } };
  let cookie;
  const res = { cookie(name, value, options) { cookie = { name, value, options }; } };
  communitySession(req, res, () => {});
  assert.equal(cookie.name, 'nora_community');
  assert.equal(cookie.value.length, 64);
  assert.equal(cookie.options.httpOnly, true);
  assert.equal(cookie.options.sameSite, 'strict');
  assert.equal(req.communitySessionHash, createHash('sha256').update(cookie.value).digest('hex'));
  assert.notEqual(req.communitySessionHash, cookie.value);
});

test('new posts are stored pending review and bind only to the anonymous session hash', async () => {
  const originalQuery = db.query;
  const calls = [];
  db.query = async (sql, params) => {
    calls.push({ sql, params });
    if (/SELECT id FROM community_moderation_logs/.test(sql)) return [];
    if (/SELECT id FROM community_categories/.test(sql)) return [{ id: 3 }];
    if (/INSERT INTO community_posts/.test(sql)) return { insertId: 21 };
    throw new Error('unexpected query');
  };
  const res = { status(code) { this.code = code; return this; }, json(body) { this.body = body; } };
  try {
    await createPost({ communitySessionHash: 'a'.repeat(64), body: {
      category: 'personal_experiences', title: 'A test story', body: 'A safe anonymous story for other members.',
    } }, res);
    assert.equal(res.code, 201);
    assert.deepEqual(res.body.data, { id: 21, status: 'pending' });
    assert.match(calls.at(-1).sql, /VALUES \(\?, \?, \?, \?, \?, 'pending'\)/);
    assert.equal(calls.at(-1).params[1], 'a'.repeat(64));
  } finally { db.query = originalQuery; }
});

test('obvious contact details are rejected before a post is stored', async () => {
  const originalQuery = db.query;
  let stored = false;
  db.query = async (sql) => {
    if (/SELECT id FROM community_moderation_logs/.test(sql)) return [];
    if (/INSERT INTO community_posts/.test(sql)) stored = true;
    return [];
  };
  try {
    await assert.rejects(createPost({ communitySessionHash: 'b'.repeat(64), body: {
      category: 'personal_experiences', title: 'A safe title', body: 'Email me at private@example.test for details.',
    } }, {}), (error) => error.status === 422 && error.fields.body === 'personal_info');
    assert.equal(stored, false);
  } finally { db.query = originalQuery; }
});

test('reports immediately move published content back to pending review', async () => {
  const originalQuery = db.query;
  const originalTransaction = db.transaction;
  const calls = [];
  db.query = async (sql) => {
    if (/SELECT id FROM community_moderation_logs/.test(sql)) return [];
    assert.match(sql, /SELECT id, status FROM community_posts/);
    return [{ id: 9, status: 'published' }];
  };
  db.transaction = async (work) => work({ query: async (sql, params) => { calls.push({ sql, params }); return { affectedRows: 1 }; } });
  const res = { status(code) { this.code = code; return this; }, json(body) { this.body = body; } };
  try {
    await reportContent({ communitySessionHash: 'c'.repeat(64), body: { content_type: 'post', content_id: 9, reason: 'abuse' } }, res);
    assert.equal(res.code, 201);
    assert.equal(calls.length, 2);
    assert.match(calls[0].sql, /INSERT INTO community_reports/);
    assert.match(calls[1].sql, /SET status = 'pending'/);
  } finally { db.query = originalQuery; db.transaction = originalTransaction; }
});

test('admin content list never returns anonymous session hashes', async () => {
  const originalQuery = db.query;
  db.query = async (sql) => {
    assert.doesNotMatch(sql, /p\.session_hash/);
    return [];
  };
  const res = { json(body) { this.body = body; } };
  try {
    await adminPosts({ query: {} }, res);
    assert.deepEqual(res.body.data.items, []);
  } finally { db.query = originalQuery; }
});

test('shared chat stores replies pending and returns only published quote previews', async () => {
  const originalQuery = db.query;
  const calls = [];
  db.query = async (sql, params) => {
    calls.push({ sql, params });
    if (/SELECT id FROM community_moderation_logs/.test(sql)) return [];
    if (/INSERT INTO community_messages/.test(sql)) {
      assert.match(sql, /WHERE \? IS NULL OR EXISTS .*status = 'published'/);
      return params[3] === 99 ? { affectedRows: 0 } : { affectedRows: 1, insertId: 31 };
    }
    if (/FROM community_messages m/.test(sql)) {
      assert.match(sql, /LEFT JOIN community_messages original ON original.id = m.reply_to_id AND original.status = 'published'/);
      return [
        { id: 4, body: 'reply to removed message', author_code: 'EEEEEEEE', reply_to_id: 1, original_id: null },
        { id: 3, body: 'a reply', author_code: 'DDDDDDDD', reply_to_id: 2, original_id: 2, original_author_code: 'CCCCCCCC', original_excerpt: 'original text' },
        { id: 2, body: 'original text', author_code: 'CCCCCCCC', reply_to_id: null, original_id: null },
      ];
    }
    throw new Error('unexpected query');
  };
  const res = { status(code) { this.code = code; return this; }, json(body) { this.body = body; } };
  const req = { communitySessionHash: 'd'.repeat(64), body: { body: 'A chat message for review.' } };
  try {
    await sendChatMessage(req, res);
    assert.equal(res.code, 201);
    assert.deepEqual(res.body.data, { id: 31, status: 'pending' });
    assert.deepEqual(calls.at(-1).params.slice(3), [null, null, null]);

    await sendChatMessage({ ...req, body: { ...req.body, reply_to_id: 2 } }, res);
    assert.deepEqual(calls.at(-1).params.slice(3), [2, 2, 2]);
    await assert.rejects(sendChatMessage({ ...req, body: { ...req.body, reply_to_id: 99 } }, res),
      (error) => error.status === 404);

    await listChatMessages(req, res);
    const [original, reply, removed] = res.body.data.items;
    assert.deepEqual([original.id, reply.id, removed.id], [2, 3, 4]);
    assert.deepEqual(reply, {
      id: 3, body: 'a reply', author_code: 'DDDDDDDD', reply_to_id: 2,
      reply_to: { author_code: 'CCCCCCCC', excerpt: 'original text' },
    });
    assert.equal(removed.reply_to, null);
  } finally { db.query = originalQuery; }
});
