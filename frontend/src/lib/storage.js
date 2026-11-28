// On-device storage only. Key names are deliberately neutral. Not encrypted.
const PREFIX = 'calc.';

export function load(key, fallback) {
  try {
    const raw = globalThis.localStorage.getItem(PREFIX + key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

/** Returns false if the browser refused, so the UI never claims a false save. */
export function save(key, value) {
  try {
    globalThis.localStorage.setItem(PREFIX + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function eraseAll() {
  try {
    Object.keys(globalThis.localStorage).filter((k) => k.startsWith(PREFIX)).forEach((k) => globalThis.localStorage.removeItem(k));
    return true;
  } catch {
    return false;
  }
}
