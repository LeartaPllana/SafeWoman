import { api } from './api.js';
import { load } from './storage.js';

const EVENTS = new Set(['sos_activation', 'guide_category_opened', 'ai_safety_session_started', 'fake_call_activated', 'fake_call_completed']);

export const activityConsent = () => load('activityConsent', false) === true;

export function recordActivity(eventType, countryId = null) {
  if (!activityConsent() || !EVENTS.has(eventType)) return Promise.resolve(false);
  return api('/user-activity', {
    method: 'POST',
    body: { consent: true, event_type: eventType, ...(Number(countryId) ? { country_id: Number(countryId) } : {}) },
    keepalive: true,
  }).then(() => true).catch(() => false);
}
