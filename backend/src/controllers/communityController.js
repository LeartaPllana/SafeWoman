import { createHash, randomBytes } from 'node:crypto';
import { db } from '../config/db.js';
import { env } from '../config/env.js';
import { HttpError, invalid, notFound } from '../utils/errors.js';
import { parseId, validate } from '../utils/validate.js';
import { Activity } from '../models/adminModel.js';

const COOKIE = 'nora_community';
const hash = (value) => createHash('sha256').update(value).digest('hex');
const cookieOptions = () => ({ httpOnly: true, sameSite: 'strict', secure: env.production, path: '/api', maxAge: 180 * 86400000 });
function cookie(req) {
  const item = (req.headers.cookie || '').split(';').map((x) => x.trim()).find((x) => x.startsWith(`${COOKIE}=`));
  const value = item?.slice(COOKIE.length + 1);
  return value && /^[a-f0-9]{64}$/.test(value) ? value : null;
}

export function communitySession(req, res, next) {
  let token = cookie(req);
  if (!token) { token = randomBytes(32).toString('hex'); res.cookie(COOKIE, token, cookieOptions()); }
  req.communitySessionHash = hash(token);
  next();
}

const sanitize = (s) => s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
const privateInfo = (s) => /[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/.test(s) ||
  /@[A-Za-z0-9_.]{3,}/.test(s) ||
  /(?:\+?\d[\d\s()./-]{7,}\d)/.test(s) ||
  /\b(?:my name is|my address is|i live at|i live in|my phone is|my number is|quhem|adresa ime|numri im|se vikam|mojata adresa|zovem se|moja adresa|moj broj telefona)\b/i.test(s) ||
  /\b(?:street address|home address|postcode|zip code)\b/i.test(s);
const threatTerms = /\b(?:kill you|i will hurt|threaten(?:ed|ing)?|rape threat|death threat|murder you)\b/i;
const spamLike = (s) => (s.match(/https?:\/\//gi) || []).length > 1 || /(.)\1{11,}/.test(s);
const flag = (s) => threatTerms.test(s) ? 'abuse_or_threat' : spamLike(s) ? 'spam' : 'none';
const CATEGORIES = ['personal_experiences','domestic_violence','relationship_support','online_harassment','emotional_support','safety_advice','recovery_healing','positive_stories','general_discussion'];
const REPORT_REASONS = ['personal_information','abuse','dangerous_advice','spam','other'];

async function enforceSession(req) {
  const [blocked] = await db.query(
    `SELECT id FROM community_moderation_logs WHERE action = 'restrict_session' AND session_hash = ?
     AND restriction_expires_at > UTC_TIMESTAMP() ORDER BY id DESC LIMIT 1`, [req.communitySessionHash],
  );
  if (blocked) throw new HttpError(429, 'community_restricted');
}

export async function pruneCommunityRecords() {
  await db.query("DELETE FROM community_reports WHERE created_at < UTC_TIMESTAMP() - INTERVAL 180 DAY");
  await db.query("DELETE FROM community_posts WHERE status IN ('removed','deleted') AND updated_at < UTC_TIMESTAMP() - INTERVAL 180 DAY");
  await db.query("DELETE FROM community_messages WHERE status IN ('removed','deleted') AND updated_at < UTC_TIMESTAMP() - INTERVAL 180 DAY");
  await db.query('DELETE FROM community_moderation_logs WHERE created_at < UTC_TIMESTAMP() - INTERVAL 365 DAY');
}

export function getSession(req, res) {
  res.json({ data: { pseudonym: 'Anonymous Member' } });
}

export async function listCategories(_req, res) {
  res.json({ data: await db.query("SELECT id, slug FROM community_categories WHERE status = 'active' ORDER BY sort_order, id") });
}

export async function listPosts(req, res) {
  const category = String(req.query.category || '');
  if (category && !CATEGORIES.includes(category)) throw invalid({ category: 'invalid' });
  const page = Math.max(1, Math.min(10000, Number.parseInt(req.query.page || '1', 10) || 1));
  const params = [req.communitySessionHash];
  let filter = "(p.status = 'published' OR (p.status = 'pending' AND p.session_hash = ?))";
  if (category) { filter += ' AND c.slug = ?'; params.push(category); }
  params.push((page - 1) * 20);
  const items = await db.query(
    `SELECT p.id, p.category_id, c.slug AS category, p.pseudonym, p.title, p.body, p.status, p.created_at,
      (p.session_hash = ?) AS is_mine,
      (SELECT COUNT(*) FROM community_reactions r WHERE r.post_id = p.id) AS support_count,
      EXISTS(SELECT 1 FROM community_reactions r WHERE r.post_id = p.id AND r.session_hash = ?) AS supported,
      (SELECT COUNT(*) FROM community_comments cm WHERE cm.post_id = p.id AND cm.status = 'published') AS comment_count
     FROM community_posts p JOIN community_categories c ON c.id = p.category_id
     WHERE ${filter} AND c.status = 'active'
     ORDER BY p.created_at DESC LIMIT 20 OFFSET ?`,
    [req.communitySessionHash, req.communitySessionHash, ...params],
  );
  res.json({ data: { items, page, hasMore: items.length === 20 } });
}

export async function createPost(req, res) {
  await enforceSession(req);
  const d = validate(req.body, {
    category: { type: 'enum', values: CATEGORIES, required: true },
    title: { type: 'string', max: 140, required: true }, body: { type: 'string', max: 4000, required: true },
  });
  d.title = sanitize(d.title); d.body = sanitize(d.body);
  if (d.title.length < 4 || d.body.length < 10) throw invalid({ body: 'too_short' });
  if (privateInfo(`${d.title}\n${d.body}`)) throw invalid({ body: 'personal_info' });
  const [category] = await db.query("SELECT id FROM community_categories WHERE slug = ? AND status = 'active'", [d.category]);
  if (!category) throw invalid({ category: 'invalid' });
  const safetyFlag = flag(`${d.title}\n${d.body}`);
  const result = await db.query(
    `INSERT INTO community_posts (category_id, session_hash, title, body, safety_flag, status)
     VALUES (?, ?, ?, ?, ?, 'pending')`, [category.id, req.communitySessionHash, d.title, d.body, safetyFlag],
  );
  res.status(201).json({ data: { id: Number(result.insertId), status: 'pending' } });
}

export async function updatePost(req, res) {
  await enforceSession(req);
  const id = parseId(req.params.id);
  const d = validate(req.body, {
    category: { type: 'enum', values: CATEGORIES, required: true },
    title: { type: 'string', max: 140, required: true }, body: { type: 'string', max: 4000, required: true },
  });
  d.title = sanitize(d.title); d.body = sanitize(d.body);
  if (d.title.length < 4 || d.body.length < 10) throw invalid({ body: 'too_short' });
  if (privateInfo(`${d.title}\n${d.body}`)) throw invalid({ body: 'personal_info' });
  const [category] = await db.query("SELECT id FROM community_categories WHERE slug = ? AND status = 'active'", [d.category]);
  if (!category) throw invalid({ category: 'invalid' });
  const safetyFlag = flag(`${d.title}\n${d.body}`);
  const result = await db.query(
    `UPDATE community_posts SET category_id = ?, title = ?, body = ?, safety_flag = ?, status = 'pending',
       moderated_by = NULL, moderated_at = NULL WHERE id = ? AND session_hash = ? AND status IN ('pending','published')`,
    [category.id, d.title, d.body, safetyFlag, id, req.communitySessionHash],
  );
  if (!result.affectedRows) throw notFound();
  res.json({ data: { id, status: 'pending' } });
}

export async function listComments(req, res) {
  const postId = parseId(req.params.id);
  const [post] = await db.query("SELECT p.id FROM community_posts p JOIN community_categories c ON c.id = p.category_id WHERE p.id = ? AND p.status = 'published' AND c.status = 'active'", [postId]);
  if (!post) throw notFound();
  const items = await db.query(
    `SELECT id, pseudonym, body, status, created_at, (session_hash = ?) AS is_mine
     FROM community_comments WHERE post_id = ? AND (status = 'published' OR (status = 'pending' AND session_hash = ?))
     ORDER BY created_at ASC LIMIT 100`, [req.communitySessionHash, postId, req.communitySessionHash],
  );
  res.json({ data: { items } });
}

export async function createComment(req, res) {
  await enforceSession(req);
  const postId = parseId(req.params.id);
  const d = validate(req.body, { body: { type: 'string', max: 1800, required: true } });
  d.body = sanitize(d.body);
  if (d.body.length < 2) throw invalid({ body: 'too_short' });
  if (privateInfo(d.body)) throw invalid({ body: 'personal_info' });
  const [post] = await db.query("SELECT p.id FROM community_posts p JOIN community_categories c ON c.id = p.category_id WHERE p.id = ? AND p.status = 'published' AND c.status = 'active'", [postId]);
  if (!post) throw notFound();
  const result = await db.query(
    `INSERT INTO community_comments (post_id, session_hash, body, safety_flag, status)
     VALUES (?, ?, ?, ?, 'pending')`, [postId, req.communitySessionHash, d.body, flag(d.body)],
  );
  res.status(201).json({ data: { id: Number(result.insertId), status: 'pending' } });
}

export async function deletePost(req, res) {
  const id = parseId(req.params.id);
  await db.transaction(async (conn) => {
    const result = await conn.query("UPDATE community_posts SET status = 'deleted', title = '', body = '' WHERE id = ? AND session_hash = ? AND status IN ('pending','published')", [id, req.communitySessionHash]);
    if (!result.affectedRows) throw notFound();
    await conn.query("UPDATE community_comments SET status = 'deleted', body = '' WHERE post_id = ? AND status IN ('pending','published')", [id]);
    await conn.query('DELETE FROM community_reactions WHERE post_id = ?', [id]);
  });
  res.json({ data: { id } });
}

export async function deleteComment(req, res) {
  const id = parseId(req.params.id);
  const result = await db.query("UPDATE community_comments SET status = 'deleted', body = '' WHERE id = ? AND session_hash = ? AND status IN ('pending','published')", [id, req.communitySessionHash]);
  if (!result.affectedRows) throw notFound();
  res.json({ data: { id } });
}

export async function listChatMessages(req, res) {
  const rows = await db.query(
    `SELECT m.id, m.pseudonym, m.body, m.status, m.created_at, (m.session_hash = ?) AS is_mine,
       UPPER(LEFT(SHA2(CONCAT('community-chat:', m.session_hash), 256), 8)) AS author_code,
       m.reply_to_id, original.id AS original_id,
       UPPER(LEFT(SHA2(CONCAT('community-chat:', original.session_hash), 256), 8)) AS original_author_code,
       LEFT(original.body, 180) AS original_excerpt
     FROM community_messages m
     LEFT JOIN community_messages original ON original.id = m.reply_to_id AND original.status = 'published'
     WHERE m.status = 'published' OR (m.status = 'pending' AND m.session_hash = ?)
     ORDER BY m.created_at DESC, m.id DESC LIMIT 100`, [req.communitySessionHash, req.communitySessionHash],
  );
  const items = rows.reverse().map(({ original_id, original_author_code, original_excerpt, ...message }) => ({
    ...message,
    reply_to: original_id ? { author_code: original_author_code, excerpt: original_excerpt } : null,
  }));
  res.json({ data: { items } });
}

export async function sendChatMessage(req, res) {
  await enforceSession(req);
  const d = validate(req.body, {
    body: { type: 'string', max: 1800, required: true },
    reply_to_id: { type: 'id' },
  });
  d.body = sanitize(d.body);
  if (d.body.length < 2) throw invalid({ body: 'too_short' });
  if (privateInfo(d.body)) throw invalid({ body: 'personal_info' });
  const result = await db.query(
    `INSERT INTO community_messages (session_hash, body, safety_flag, reply_to_id, status)
     SELECT ?, ?, ?, ?, 'pending' FROM DUAL
     WHERE ? IS NULL OR EXISTS (SELECT 1 FROM community_messages WHERE id = ? AND status = 'published')`,
    [req.communitySessionHash, d.body, flag(d.body), d.reply_to_id, d.reply_to_id, d.reply_to_id],
  );
  if (!result.affectedRows) throw notFound();
  res.status(201).json({ data: { id: Number(result.insertId), status: 'pending' } });
}

export async function deleteChatMessage(req, res) {
  const id = parseId(req.params.id);
  const result = await db.query("UPDATE community_messages SET status = 'deleted', body = '' WHERE id = ? AND session_hash = ? AND status IN ('pending','published')", [id, req.communitySessionHash]);
  if (!result.affectedRows) throw notFound();
  res.json({ data: { id } });
}

export async function toggleReaction(req, res) {
  await enforceSession(req);
  const id = parseId(req.params.id);
  const [post] = await db.query("SELECT p.id FROM community_posts p JOIN community_categories c ON c.id = p.category_id WHERE p.id = ? AND p.status = 'published' AND c.status = 'active'", [id]);
  if (!post) throw notFound();
  const [existing] = await db.query('SELECT post_id FROM community_reactions WHERE post_id = ? AND session_hash = ?', [id, req.communitySessionHash]);
  if (existing) await db.query('DELETE FROM community_reactions WHERE post_id = ? AND session_hash = ?', [id, req.communitySessionHash]);
  else await db.query('INSERT INTO community_reactions (post_id, session_hash) VALUES (?, ?)', [id, req.communitySessionHash]);
  const [count] = await db.query('SELECT COUNT(*) AS total FROM community_reactions WHERE post_id = ?', [id]);
  res.json({ data: { supported: !existing, support_count: Number(count.total) } });
}

export async function reportContent(req, res) {
  await enforceSession(req);
  const d = validate(req.body, {
    content_type: { type: 'enum', values: ['post','comment','message'], required: true },
    content_id: { type: 'id', required: true }, reason: { type: 'enum', values: REPORT_REASONS, required: true },
  });
  const table = { post: 'community_posts', comment: 'community_comments', message: 'community_messages' }[d.content_type];
  const [item] = await db.query(`SELECT id, status${d.content_type === 'comment' ? ', post_id' : ''} FROM ${table} WHERE id = ?`, [d.content_id]);
  if (!item || !['published','pending'].includes(item.status)) throw notFound();
  await db.transaction(async (conn) => {
    await conn.query(
      `INSERT INTO community_reports (content_type, content_id, reporter_hash, reason)
       VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE status = 'new', reason = VALUES(reason), created_at = CURRENT_TIMESTAMP`,
      [d.content_type, d.content_id, req.communitySessionHash, d.reason],
    );
    if (item.status === 'published') await conn.query(`UPDATE ${table} SET status = 'pending', moderated_by = NULL, moderated_at = NULL WHERE id = ?`, [d.content_id]);
  });
  res.status(201).json({ data: { reported: true } });
}

async function log(req, action, type = null, id = null, sessionHash = null, expiresAt = null) {
  await db.query(
    'INSERT INTO community_moderation_logs (admin_id, action, entity_type, entity_id, session_hash, restriction_expires_at) VALUES (?, ?, ?, ?, ?, ?)',
    [req.admin.id, action, type, id, sessionHash, expiresAt],
  );
  await Activity.log(req.admin.id, `community_${action}`, type, id);
}

export async function stats(_req, res) {
  const [totals] = await db.query(
    `SELECT (SELECT COUNT(*) FROM community_posts WHERE status <> 'deleted') AS total_posts,
      (SELECT COUNT(*) FROM community_comments WHERE status <> 'deleted') AS total_comments,
      (SELECT COUNT(*) FROM community_messages WHERE status <> 'deleted') AS total_messages,
      (SELECT COUNT(*) FROM community_reactions) AS total_support,
      (SELECT COUNT(*) FROM community_posts WHERE status = 'pending') + (SELECT COUNT(*) FROM community_comments WHERE status = 'pending') + (SELECT COUNT(*) FROM community_messages WHERE status = 'pending') AS pending_moderation,
      (SELECT COUNT(*) FROM community_posts WHERE status = 'removed') + (SELECT COUNT(*) FROM community_comments WHERE status = 'removed') + (SELECT COUNT(*) FROM community_messages WHERE status = 'removed') AS removed_content,
      (SELECT COUNT(*) FROM community_reports WHERE content_type = 'post') AS reported_posts,
      (SELECT COUNT(*) FROM community_reports WHERE content_type = 'comment') AS reported_comments,
      (SELECT COUNT(*) FROM community_reports WHERE content_type = 'message') AS reported_messages,
      (SELECT COUNT(*) FROM community_posts WHERE created_at >= UTC_TIMESTAMP() - INTERVAL 7 DAY AND status <> 'deleted') AS posts_last_7_days,
      (SELECT COUNT(*) FROM community_comments WHERE created_at >= UTC_TIMESTAMP() - INTERVAL 7 DAY AND status <> 'deleted') AS comments_last_7_days,
      (SELECT COUNT(*) FROM community_reactions WHERE created_at >= UTC_TIMESTAMP() - INTERVAL 7 DAY) AS support_last_7_days,
      (SELECT COUNT(*) FROM community_reports WHERE created_at >= UTC_TIMESTAMP() - INTERVAL 7 DAY) AS reports_last_7_days,
      (SELECT COUNT(*) FROM community_messages WHERE created_at >= UTC_TIMESTAMP() - INTERVAL 7 DAY AND status <> 'deleted') AS messages_last_7_days`,
  );
  res.json({ data: totals });
}

export async function adminMessages(req, res) {
  const status = String(req.query.status || '');
  if (status && !['pending','published','removed','deleted'].includes(status)) throw invalid({ status: 'invalid' });
  const where = status ? 'WHERE status = ?' : "WHERE status <> 'deleted'";
  const items = await db.query(
    `SELECT id, body, status, safety_flag, created_at,
      (SELECT COUNT(*) FROM community_reports r WHERE r.content_type = 'message' AND r.content_id = community_messages.id AND r.status = 'new') AS open_reports
     FROM community_messages ${where} ORDER BY (status = 'pending') DESC, created_at DESC LIMIT 250`, status ? [status] : [],
  );
  res.json({ data: { items } });
}

export async function adminPosts(req, res) {
  const status = String(req.query.status || '');
  if (status && !['pending','published','removed','deleted'].includes(status)) throw invalid({ status: 'invalid' });
  const where = status ? 'WHERE p.status = ?' : "WHERE p.status <> 'deleted'";
  const items = await db.query(
    `SELECT p.id, p.title, p.body, p.status, p.safety_flag, p.created_at,
      c.slug AS category,
      (SELECT COUNT(*) FROM community_reports r WHERE r.content_type = 'post' AND r.content_id = p.id AND r.status = 'new') AS open_reports
     FROM community_posts p JOIN community_categories c ON c.id = p.category_id ${where}
     ORDER BY (p.status = 'pending') DESC, p.created_at DESC LIMIT 250`, status ? [status] : [],
  );
  res.json({ data: { items } });
}

export async function adminComments(req, res) {
  const status = String(req.query.status || '');
  if (status && !['pending','published','removed','deleted'].includes(status)) throw invalid({ status: 'invalid' });
  const where = status ? 'WHERE cm.status = ?' : "WHERE cm.status <> 'deleted'";
  const items = await db.query(
    `SELECT cm.id, cm.post_id, cm.body, cm.status, cm.safety_flag, cm.created_at, p.title AS post_title,
      (SELECT COUNT(*) FROM community_reports r WHERE r.content_type = 'comment' AND r.content_id = cm.id AND r.status = 'new') AS open_reports
     FROM community_comments cm JOIN community_posts p ON p.id = cm.post_id ${where}
     ORDER BY (cm.status = 'pending') DESC, cm.created_at DESC LIMIT 250`, status ? [status] : [],
  );
  res.json({ data: { items } });
}

export async function adminReports(_req, res) {
  const items = await db.query(
    `SELECT r.id, r.content_type, r.content_id, r.reason, r.status, r.created_at,
      CASE WHEN r.content_type = 'post' THEN p.title WHEN r.content_type = 'comment' THEN LEFT(cm.body, 180) ELSE LEFT(m.body, 180) END AS content_preview,
      CASE WHEN r.content_type = 'post' THEN p.status WHEN r.content_type = 'comment' THEN cm.status ELSE m.status END AS content_status
     FROM community_reports r
     LEFT JOIN community_posts p ON r.content_type = 'post' AND p.id = r.content_id
     LEFT JOIN community_comments cm ON r.content_type = 'comment' AND cm.id = r.content_id
     LEFT JOIN community_messages m ON r.content_type = 'message' AND m.id = r.content_id
     WHERE r.status = 'new' ORDER BY r.created_at DESC LIMIT 250`,
  );
  res.json({ data: { items } });
}

export async function moderateContent(req, res) {
  const type = req.params.type;
  if (!['posts','comments','messages'].includes(type)) throw invalid({ type: 'invalid' });
  const id = parseId(req.params.id);
  const d = validate(req.body, { action: { type: 'enum', values: ['approve','remove'], required: true } });
  const table = { posts: 'community_posts', comments: 'community_comments', messages: 'community_messages' }[type];
  const [item] = await db.query(`SELECT id${type === 'posts' ? ', category_id' : ''} FROM ${table} WHERE id = ?`, [id]);
  if (!item) throw notFound();
  const status = d.action === 'approve' ? 'published' : 'removed';
  if (d.action === 'approve' && type === 'posts') {
    const [category] = await db.query("SELECT id FROM community_categories WHERE id = ? AND status = 'active'", [item.category_id]);
    if (!category) throw new HttpError(409, 'community_category_inactive');
  }
  await db.query(`UPDATE ${table} SET status = ?, moderated_by = ?, moderated_at = CURRENT_TIMESTAMP WHERE id = ?`, [status, req.admin.id, id]);
  await log(req, `${d.action}_${type.slice(0, -1)}`, type.slice(0, -1), id);
  res.json({ data: { id, status } });
}

export async function resolveReport(req, res) {
  const id = parseId(req.params.id);
  const { status } = validate(req.body, { status: { type: 'enum', values: ['resolved','dismissed'], required: true } });
  const result = await db.query('UPDATE community_reports SET status = ?, resolved_by = ?, resolved_at = CURRENT_TIMESTAMP WHERE id = ? AND status = \'new\'', [status, req.admin.id, id]);
  if (!result.affectedRows) throw notFound();
  await log(req, `${status}_report`, 'report', id);
  res.json({ data: { id, status } });
}

export async function restrictSession(req, res) {
  const type = req.params.type;
  if (!['posts','comments','messages'].includes(type)) throw invalid({ type: 'invalid' });
  const id = parseId(req.params.id);
  const { hours } = validate(req.body, { hours: { type: 'int', min: 1, max: 168, required: true } });
  const table = { posts: 'community_posts', comments: 'community_comments', messages: 'community_messages' }[type];
  const [item] = await db.query(`SELECT session_hash FROM ${table} WHERE id = ?`, [id]);
  if (!item) throw notFound();
  const expires = new Date(Date.now() + hours * 3600000).toISOString().slice(0, 19).replace('T', ' ');
  await log(req, 'restrict_session', type.slice(0, -1), id, item.session_hash, expires);
  res.json({ data: { restricted_for_hours: hours } });
}

export async function listAdminCategories(_req, res) {
  res.json({ data: await db.query('SELECT id, slug, status, sort_order FROM community_categories ORDER BY sort_order, id') });
}

export async function updateCategory(req, res) {
  const id = parseId(req.params.id);
  const { status } = validate(req.body, { status: { type: 'enum', values: ['active','inactive'], required: true } });
  const result = await db.query('UPDATE community_categories SET status = ? WHERE id = ?', [status, id]);
  if (!result.affectedRows) throw notFound();
  await log(req, `category_${status}`, 'category', id);
  res.json({ data: { id, status } });
}
