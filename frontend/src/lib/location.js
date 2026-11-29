export const mapLink = ({ lat, lng }) => `https://www.google.com/maps?q=${lat.toFixed(6)},${lng.toFixed(6)}`;

export const buildMessage = (text, position, include) =>
  include && position ? `${text.trim()}\n${mapLink(position)}` : text.trim();

/** Resolves to { status, position }. Never rejects and never invents a position. */
export function requestPosition(geo = globalThis.navigator?.geolocation, timeout = 12000, { quick = false } = {}) {
  return new Promise((resolve) => {
    if (!geo) return resolve({ status: 'unsupported', position: null });
    geo.getCurrentPosition(
      (p) => resolve({ status: 'ready', position: { lat: p.coords.latitude, lng: p.coords.longitude, accuracy: Math.round(p.coords.accuracy), at: p.timestamp } }),
      (e) => resolve({ status: e.code === 1 ? 'denied' : 'unavailable', position: null }),
      { enableHighAccuracy: !quick, timeout, maximumAge: quick ? 0 : 15000 },
    );
  });
}

/** 'handed_off' means the share sheet accepted the data. It does NOT mean sent or delivered. */
export async function shareText(text, nav = globalThis.navigator) {
  if (!nav?.share) return 'unsupported';
  try {
    await nav.share({ text });
    return 'handed_off';
  } catch (err) {
    return err?.name === 'AbortError' ? 'cancelled' : 'failed';
  }
}

export async function copyText(text, nav = globalThis.navigator) {
  try {
    await nav.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
