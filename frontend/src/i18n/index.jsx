import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { load, save } from '../lib/storage.js';
import sq from './sq.js';
import mk from './mk.js';
import bcms from './bcms.js';
import en from './en.js';
import { REGIONAL_LABELS } from './regional.js';

export const DICTS = { en, sq, mk, bcms };
export const LANGUAGES = [['en', 'English'], ['sq', 'Shqip'], ['mk', 'Macedonian'], ['bcms', 'Serbian / Bosnian / Croatian']];
export const APP_LANGUAGES = [
  ['en', 'English'], ['sq', 'Shqip'], ['mk', 'Македонски'],
  ['bs', 'Bosanski'], ['hr', 'Hrvatski'], ['sr', 'Srpski'],
];
const REGIONAL_LOCALES = ['bs', 'hr', 'sr'];

function initialLocale() {
  if (!load('languageSelected', false)) return 'en';
  const saved = load('lang', 'en');
  if (saved === 'bcms') {
    const regional = load('assistantRegionalLanguage', 'bs');
    return REGIONAL_LOCALES.includes(regional) ? regional : 'bs';
  }
  return APP_LANGUAGES.some(([code]) => code === saved) ? saved : 'en';
}

const Ctx = createContext(null);

export function I18nProvider({ children, preferenceKey }) {
  // Existing installs used Albanian as the built-in default. Treat that old
  // implicit value as English once; choices made in the new selector persist.
  const [locale, setLocale] = useState(() => {
    if (!preferenceKey) return initialLocale();
    const saved = load(preferenceKey, 'en');
    return APP_LANGUAGES.some(([code]) => code === saved) ? saved : 'en';
  });
  useEffect(() => { document.documentElement.lang = locale === 'sr' ? 'sr-Latn' : locale; }, [locale]);
  const setLang = useCallback((code) => {
    const next = code === 'bcms' ? 'bs' : code;
    if (preferenceKey) {
      save(preferenceKey, next);
    } else {
      save('lang', next);
      save('languageSelected', true);
    }
    setLocale(next);
  }, [preferenceKey]);
  const lang = REGIONAL_LOCALES.includes(locale) ? 'bcms' : locale;
  const value = useMemo(() => ({
    lang, locale, setLang,
    t: (key) => REGIONAL_LABELS[locale]?.[key] ?? DICTS[lang][key] ?? en[key] ?? key,
  }), [lang, locale, setLang]);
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

