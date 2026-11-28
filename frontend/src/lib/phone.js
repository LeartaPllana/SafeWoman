export const normalisePhone = (p) => String(p).trim().replace(/(?!^\+)[^\d]/g, '');
export const isValidPhone = (p) => /^\+?[0-9 ()\-/.]{2,40}$/.test(String(p).trim()) && /^\+?\d{2,20}$/.test(normalisePhone(p));
export const telHref = (p) => `tel:${normalisePhone(p)}`;
// "?&body=" is understood by both current iOS and Android messaging apps.
export const smsHref = (p, body) => `sms:${p ? normalisePhone(p) : ''}?&body=${encodeURIComponent(body)}`;
/** A heuristic only: browsers cannot tell a page whether the device can place calls. */
export const probablyPhone = () => /Android|iPhone|iPod|Mobile/i.test(globalThis.navigator?.userAgent || '');
