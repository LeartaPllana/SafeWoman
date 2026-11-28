import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { load, save } from '../lib/storage.js';
import sq from './sq.js';
import mk from './mk.js';
import bcms from './bcms.js';
import en from './en.js';

export const DICTS = { en, sq, mk, bcms };
export const LANGUAGES = [['en', 'English'], ['sq', 'Shqip'], ['mk', 'Macedonian'], ['bcms', 'Bosnian / Croatian / Serbian']];
const HTML_LANG = { en: 'en', sq: 'sq', mk: 'mk', bcms: 'bs' };

const Ctx = createContext(null);

export function I18nProvider({ children }) {
  // Existing installs used Albanian as the built-in default. Treat that old
  // implicit value as English once; choices made in the new selector persist.
  const [lang, setLangState] = useState(() => (load('languageSelected', false) && DICTS[load('lang', 'en')] ? load('lang', 'en') : 'en'));
  useEffect(() => { document.documentElement.lang = HTML_LANG[lang]; }, [lang]);
  const setLang = useCallback((l) => { save('lang', l); save('languageSelected', true); setLangState(l); }, []);
  const value = useMemo(() => ({ lang, setLang, t: (k) => DICTS[lang][k] ?? en[k] ?? k }), [lang, setLang]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useI18n = () => useContext(Ctx);

export function formatDate(value, withTime = false) {
  if (!value) return null;
  const d = typeof value === 'number' ? new Date(value) : new Date(`${String(value).replace(' ', 'T')}${String(value).length <= 19 ? 'Z' : ''}`);
  if (Number.isNaN(d.getTime())) return null;
  const p = (n) => String(n).padStart(2, '0');
  const date = `${p(d.getDate())}.${p(d.getMonth() + 1)}.${d.getFullYear()}`;
  return withTime ? `${date} ${p(d.getHours())}:${p(d.getMinutes())}` : date;
}

