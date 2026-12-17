// Small allow-list validator: only declared fields survive.
import { invalid } from './errors.js';

export const UI_LANGS = ['en', 'sq', 'mk', 'bcms'];

const checks = {
  string: (v, r) => typeof v === 'string' && v.length <= (r.max ?? 255),
  phone: (v) => typeof v === 'string' && /^\+?[0-9 ()\-/.]{2,40}$/.test(v) && /\d{2}/.test(v),
  email: (v) => typeof v === 'string' && v.length <= 190 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v),
  url: (v) => {
    if (typeof v !== 'string' || v.length > 500) return false;
    try { return ['http:', 'https:'].includes(new URL(v).protocol); } catch { return false; }
  },
  id: (v) => Number.isInteger(v) && v > 0,
  int: (v, r) => Number.isInteger(v) && v >= (r.min ?? 0) && v <= (r.max ?? 1e9),
  bool: (v) => typeof v === 'boolean',
  enum: (v, r) => r.values.includes(v),
  idList: (v) => Array.isArray(v) && v.length <= 50 && v.every((x) => Number.isInteger(x) && x > 0),
  codeList: (v) => Array.isArray(v) && v.length <= 20 && v.every((x) => typeof x === 'string' && /^[a-z]{2,8}$/.test(x)),
};

/** rules: { field: { type, required?, max?, ... } }. With partial=true, absent fields are skipped. */
export function validate(body, rules, { partial = false } = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw invalid({ body: 'invalid' });
  const out = {};
  const errors = {};
  for (const [key, rule] of Object.entries(rules)) {
    let v = body[key];
    if (partial && v === undefined) continue;
    if (typeof v === 'string') v = v.trim();
    if (v === undefined || v === null || v === '') {
      if (rule.required) errors[key] = 'required';
      else out[key] = null;
      continue;
    }
    if (!checks[rule.type](v, rule)) errors[key] = 'invalid';
    else out[key] = Array.isArray(v) ? [...new Set(v)] : v;
  }
  if (Object.keys(errors).length) throw invalid(errors);
  return out;
}

export function parseId(value) {
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) throw invalid({ id: 'invalid' });
  return n;
}

export function passwordProblem(p) {
  // bcrypt only uses the first 72 bytes.
  if (typeof p !== 'string' || p.length < 12 || Buffer.byteLength(p) > 72) {
    return 'Password must be 12 to 72 characters.';
  }
  if (!/[A-Za-z]/.test(p) || !/\d/.test(p)) return 'Password needs letters and numbers.';
  return null;
}
