import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { load, save } from '../lib/storage.js';
import sq from './sq.js';
import mk from './mk.js';
import en from './en.js';
import bs from './bs.js';
import hr from './hr.js';
import sr from './sr.js';
import helplineTranslations from './helplineTranslations.js';
import simulationTranslations from './simulationTranslations.js';
import callScreenTranslations from './callScreenTranslations.js';
import eraseTranslations from './eraseTranslations.js';
import assistantTranslations from './assistantTranslations.js';
import helplineDirectoryTranslations from './helplineDirectoryTranslations.js';
import guideTranslations from './guideTranslations.js';

// Overlays contain only the keys introduced by a feature. They must be merged
// into the complete locale dictionaries; spreading an overlay at the top level
// would replace an entire language with just that feature's keys and trigger
// the English fallback for everything else.
const BASE_DICTS = { en, sq, mk, bs, hr, sr };
const LOCALE_OVERLAYS = [helplineTranslations, simulationTranslations, callScreenTranslations, eraseTranslations, assistantTranslations, helplineDirectoryTranslations, guideTranslations];
const withOverlays = (code) => Object.freeze(LOCALE_OVERLAYS.reduce(
  (dictionary, overlay) => ({ ...dictionary, ...(overlay[code] || {}) }),
  { ...(BASE_DICTS[code] || en) },
));
export const DICTS = Object.freeze(Object.fromEntries(Object.keys(BASE_DICTS).map((code) => [code, withOverlays(code)])));
export const LANGUAGES = [['en', 'English'], ['sq', 'Shqip'], ['mk', 'Macedonian'], ['bcms', 'Serbian / Bosnian / Croatian']];
export const APP_LANGUAGES = [
  ['en', 'English'], ['sq', 'Shqip'], ['mk', 'Македонски'],
  ['bs', 'Bosanski'], ['hr', 'Hrvatski'], ['sr', 'Srpski'],
];
const REGIONAL_LOCALES = ['bs', 'hr', 'sr'];

// Serbian uses standard Ekavian wording. Regional dictionaries intentionally
// contain shared B/C/S fallbacks, so normalize every fallback string here to
// prevent Croatian/Ijekavian text leaking into the Serbian interface.
const SERBIAN_EKAVIAN = [
  [/Podijel/gu, 'Podel'], [/podijel/gu, 'podel'],
  [/prijeti/gu, 'preti'], [/Prijeti/gu, 'Preti'],
  [/izvješt/gu, 'izvešt'], [/Izvješt/gu, 'Izvešt'],
  [/glasnoće/gu, 'jačine zvuka'], [/Glasnoće/gu, 'Jačine zvuka'],
  [/preglednika/gu, 'pregledača'], [/Preglednika/gu, 'Pregledača'],
  [/pregledniku/gu, 'pregledaču'], [/Pregledniku/gu, 'Pregledaču'],
  [/pokuš/gu, 'pokuš'], [/Pokuš/gu, 'Pokuš'],
  [/grešk/gu, 'grešk'], [/sreć/gu, 'sreć'],
  [/sigurn/gu, 'bezbed'], [/Sigurn/gu, 'Bezbed'],
  [/osjeć/gu, 'oseć'], [/Osjeć/gu, 'Oseć'],
  [/držav/gu, 'držav'], [/državu/gu, 'državu'],
  [/slučaj/gu, 'slučaj'], [/izvješć/gu, 'izvešć'],
  [/hitni poziv/gu, 'hitni poziv'],
];

function toSerbian(value) {
  return typeof value === 'string'
    ? SERBIAN_EKAVIAN.reduce((text, [from, to]) => text.replace(from, to), value)
    : value;
}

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
  const lang = locale;
  const value = useMemo(() => ({
    lang, locale, setLang,
    t: (key) => {
      const value = DICTS[lang]?.[key] ?? en[key] ?? key;
      return locale === 'sr' ? toSerbian(value) : value;
    },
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

