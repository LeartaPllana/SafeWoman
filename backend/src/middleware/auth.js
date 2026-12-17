import { createHash, randomBytes } from 'node:crypto';
import { env } from '../config/env.js';
import { Sessions } from '../models/adminModel.js';
import { HttpError, handle } from '../utils/errors.js';

export const COOKIE = 'nora_admin';
export const DEMO_COOKIE = 'nora_demo';
const hashToken = (t) => createHash('sha256').update(t).digest('hex');

function readCookie(req) {
  for (const part of (req.headers.cookie || '').split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === COOKIE) return v.join('=');
  }
  return null;
}

const cookieOptions = () => ({ httpOnly: true, sameSite: 'strict', secure: env.production, path: '/api' });

export async function startSession(res, adminId) {
  const token = randomBytes(32).toString('hex');
  const maxAge = env.sessionHours * 3600 * 1000;
  await Sessions.create(hashToken(token), adminId, Date.now() + maxAge);
  res.cookie(COOKIE, token, { ...cookieOptions(), maxAge });
}

export async function endSession(req, res) {
  const token = readCookie(req);
  if (token) await Sessions.remove(hashToken(token));
  res.clearCookie(COOKIE, cookieOptions());
}

export const currentTokenHash = (req) => {
  const t = readCookie(req);
  return t ? hashToken(t) : null;
};

export async function loadAdmin(req) {
  const token = readCookie(req);
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  return Sessions.findAdmin(hashToken(token), Date.now());
}

export const readDemoToken = (req) => {
  for (const part of (req.headers.cookie || '').split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === DEMO_COOKIE) return v.join('=');
  }
  return null;
};

export const requireAuth = handle(async (req, _res, next) => {
  req.admin = await loadAdmin(req);
  if (!req.admin) throw new HttpError(401, 'unauthorized');
  next();
});

/** super_admin is always allowed. */
export const requireRole = (...roles) => (req, _res, next) => {
  if (req.admin.role === 'super_admin' || roles.includes(req.admin.role)) return next();
  return next(new HttpError(403, 'forbidden'));
};

/** For GET routes shared by the public app and the dashboard (?scope=admin). */
export const optionalAdminScope = handle(async (req, _res, next) => {
  if (req.query.scope === 'admin') {
    req.admin = await loadAdmin(req);
    if (!req.admin) throw new HttpError(401, 'unauthorized');
  }
  next();
});
