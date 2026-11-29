import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';
import { HttpError } from '../utils/errors.js';

const limiter = (windowMs, max) => rateLimit({
  windowMs, max, standardHeaders: true, legacyHeaders: false,
  handler: (_req, res) => res.status(429).json({ error: 'rate_limited' }),
});

export const apiLimiter = limiter(15 * 60 * 1000, 600);
export const loginLimiter = limiter(15 * 60 * 1000, 10);
export const emergencyCaseLimiter = limiter(15 * 60 * 1000, 5);
export const locationShareLimiter = limiter(60 * 1000, 12);
export const userActivityLimiter = limiter(15 * 60 * 1000, 60);
export const safetyAssistantLimiter = limiter(15 * 60 * 1000, 20);
export const aiAudioLimiter = limiter(15 * 60 * 1000, 20);
export const communityReadLimiter = limiter(15 * 60 * 1000, 120);
export const communityWriteLimiter = limiter(15 * 60 * 1000, 12);

// CSRF defence in depth (in addition to SameSite=Strict): state-changing requests
// must carry a custom header, which cross-site forms cannot set.
export function csrfGuard(req, _res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  if (req.headers['x-requested-with'] !== 'nora-admin') return next(new HttpError(403, 'csrf_rejected'));
  const origin = req.headers.origin;
  if (origin && !env.corsOrigins.includes(origin)) {
    let host = null;
    try { host = new URL(origin).host; } catch { /* invalid origin */ }
    if (host !== req.headers.host) return next(new HttpError(403, 'csrf_rejected'));
  }
  return next();
}
