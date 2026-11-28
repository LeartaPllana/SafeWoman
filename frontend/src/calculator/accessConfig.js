import { load, save } from '../lib/storage.js';

export const TRIGGER_KEYS = ['0','1','2','3','4','5','6','7','8','9','+','−','×','÷','=','.'];
export const DEFAULT_ACCESS = { keys: TRIGGER_KEYS, duration: 1500, code: '' };
export const MIN_DURATION = 800;
export const MAX_DURATION = 3000;

/** Always returns a usable configuration, so bad storage can never lock the user out. */
export function sanitiseAccess(raw) {
  const keys = Array.isArray(raw?.keys) ? raw.keys.filter((k) => TRIGGER_KEYS.includes(k)) : [];
  const duration = Number(raw?.duration);
  return {
    keys: keys.length ? keys : DEFAULT_ACCESS.keys,
    duration: Number.isFinite(duration) ? Math.min(MAX_DURATION, Math.max(MIN_DURATION, duration)) : DEFAULT_ACCESS.duration,
    code: /^\d{4,8}$/.test(raw?.code) ? raw.code : '',
  };
}
export const loadAccess = () => sanitiseAccess(load('access', DEFAULT_ACCESS));
export const saveAccess = (cfg) => save('access', sanitiseAccess(cfg));
