// Trusted contacts live only in this browser. They are never sent to the server.
import { load, save } from '../lib/storage.js';
import { isValidPhone } from '../lib/phone.js';

export const loadContacts = () => {
  const list = load('contacts', []);
  return Array.isArray(list) ? list.filter((c) => c && c.id && c.name && c.phone) : [];
};

export function upsertContact(list, { id, name, phone }) {
  const clean = { id: id || `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, name: String(name).trim().slice(0, 60), phone: String(phone).trim() };
  if (!clean.name || !isValidPhone(clean.phone)) return null;
  return list.some((c) => c.id === clean.id) ? list.map((c) => (c.id === clean.id ? clean : c)) : [...list, clean];
}
export const removeContact = (list, id) => list.filter((c) => c.id !== id);
export const saveContacts = (list) => save('contacts', list);
