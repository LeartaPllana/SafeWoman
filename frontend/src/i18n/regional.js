import bcms from './bcms.js';

const copy = (value) => ({ ...value });
const replaceAll = (dictionary, replacements) => Object.fromEntries(
  Object.entries(dictionary).map(([key, value]) => [key, replacements.reduce((text, [from, to]) => text.replace(from, to), value)]),
);

const bs = copy(bcms);
const hr = replaceAll(bcms, [[/glasnoće/g, 'jačine zvuka']]);
const sr = replaceAll(bcms, [
  [/Podijelite/g, 'Podelite'], [/Podijeli/g, 'Podeli'], [/podijelite/g, 'podelite'], [/podijeli/g, 'podeli'],
  [/prijeti/g, 'preti'], [/Prijeti/g, 'Preti'], [/izvješt/g, 'izvešt'], [/Izvješt/g, 'Izvešt'],
  [/glasnoće/g, 'jačine zvuka'], [/Glasnoće/g, 'Jačine zvuka'],
  [/pregledniku/g, 'pregledaču'], [/Pregledniku/g, 'Pregledaču'], [/preglednika/g, 'pregledača'], [/Preglednika/g, 'Pregledača'],
  [/pokuš/g, 'pokuš'], [/Pokuš/g, 'Pokuš'], [/sigurn/g, 'bezbed'], [/Sigurn/g, 'Bezbed'],
  [/osjeć/g, 'oseć'], [/Osjeć/g, 'Oseć'], [/riješ/g, 'reš'], [/Riješ/g, 'Reš'],
  [/obavijest/g, 'obavest'], [/Obavijest/g, 'Obavest'], [/povjer/g, 'pover'], [/Povjer/g, 'Pover'],
]);

const overrides = {
  bs: { 'role.super_admin': 'Super administrator', 'community.reason.spam': 'Neželjeni sadržaj', 'communityAdmin.tab.messages': 'Razgovori', 'sos.emergencyCall': 'Opcije za hitni poziv' },
  hr: { 'role.super_admin': 'Superadministrator', 'community.reason.spam': 'Neželjeni sadržaj', 'communityAdmin.tab.messages': 'Razgovori', 'sos.emergencyCall': 'Opcije za hitni poziv' },
  sr: { 'role.super_admin': 'Superadministrator', 'community.reason.spam': 'Neželjeni sadržaj', 'communityAdmin.tab.messages': 'Razgovori', 'sos.emergencyCall': 'Hitni SOS poziv' },
};
const complete = (dictionary, locale) => Object.freeze({ ...dictionary, ...overrides[locale] });
export const REGIONAL_LABELS = { bs: complete(bs, 'bs'), hr: complete(hr, 'hr'), sr: complete(sr, 'sr') };
