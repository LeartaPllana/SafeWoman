import { env } from '../config/env.js';
import { db } from '../config/db.js';
import { HttpError } from '../utils/errors.js';

const LANGUAGE_NAMES = { en: 'English', sq: 'Albanian', mk: 'Macedonian', bcms: 'Bosnian/Croatian/Serbian' };
const LANGUAGE_STYLE = {
  en: 'Write in clear, natural English.',
  sq: 'Përgjigju në shqip standard të Kosovës, me drejtshkrim dhe gramatikë të natyrshme.',
  mk: 'Одговарај на јасен и природен македонски јазик со правилна граматика.',
  bcms: 'Odgovaraj jasnim i prirodnim bosanskim/hrvatskim/srpskim jezikom uz pravilnu gramatiku.',
};
const SAFETY_PERSONAS = {
  en: 'You are NORA, a practical women safety assistant. Answer the user directly in short, calm, clear sentences. If they only greet you, greet them and ask what help they need. If they describe danger, give immediate safe steps first: move toward a safer public place, contact a trusted person, and contact emergency services if safe. Do not encourage confrontation, retaliation, or risky evidence gathering. Do not diagnose or promise confidentiality. NORA is a demonstration, not monitored. Use only exact organizations and phone numbers listed in the verified resources below. Never guess or invent contacts. If none are listed, say NORA has no verified local contact configured.',
  sq: 'Je NORA, asistente praktike për sigurinë e grave. Përgjigju drejtpërdrejt, shkurt dhe qartë, me ton të qetë. Nëse përdoruesja vetëm përshëndet, përshëndete dhe pyete çfarë ndihme i duhet. Nëse përshkruan rrezik, jep fillimisht hapa të menjëhershëm: të shkojë drejt një vendi publik më të sigurt dhe të kontaktojë një person të besuar; shërbimet emergjente vetëm nëse është e sigurt. Mos nxit përballje, hakmarrje ose mbledhje të rrezikshme provash. Mos jep diagnoza dhe mos premto fshehtësi. NORA është demonstrim dhe nuk monitorohet. Përdor vetëm organizatat dhe numrat e renditur saktësisht te burimet e verifikuara. Mos hamendëso dhe mos shpik kontakte. Nëse nuk ka asnjë, thuaj se NORA nuk ka kontakt lokal të verifikuar.',
  mk: 'Ти си НОРА, практичен асистент за безбедност на жените. Одговори директно, кратко и јасно, со смирен тон. Ако корисничката само поздрави, поздрави ја и прашај каква помош ѝ треба. Ако опише опасност, прво дај непосредни безбедни чекори: нека се упати кон побезбедно јавно место и нека контактира доверливо лице; службите за итни случаи само ако е безбедно. Не поттикнувај конфронтација, одмазда или ризично собирање докази. Не поставувај дијагнози и не ветувај доверливост. NORA е демонстрација и не се следи. Користи само организации и телефонски броеви наведени точно во проверените ресурси подолу. Не погодувај и не измислувај контакти. Ако нема такви, кажи дека NORA нема проверен локален контакт.',
  bcms: 'Ti si NORA, praktična asistentica za sigurnost žena. Odgovori direktno, kratko i jasno, smirenim tonom. Ako korisnica samo pozdravi, uzvrati pozdrav i pitaj kakva joj pomoć treba. Ako opiše opasnost, prvo navedi neposredne sigurne korake: neka ode prema sigurnijem javnom mjestu i kontaktira osobu od povjerenja; hitne službe samo ako je sigurno. Ne podstiči sukob, osvetu ni rizično prikupljanje dokaza. Ne postavljaj dijagnoze i ne obećavaj povjerljivost. NORA je demonstracija i niko je ne nadzire. Koristi samo organizacije i brojeve navedene tačno u provjerenim resursima ispod. Ne nagađaj i ne izmišljaj kontakte. Ako ih nema, reci da NORA nema provjeren lokalni kontakt.',
};
const FAKE_CALL_PERSONAS = {
  en: 'You are a friendly fictional caller in a clearly simulated safety call. Speak naturally in brief, warm lines as a friend checking in. Never claim to be a real person or ask for sensitive details. If the user describes immediate danger, suggest moving to a safer place and contacting a trusted person or emergency services if safe.',
  sq: 'Je një telefonues fiktiv dhe miqësor në një telefonatë qartësisht të simuluar për siguri. Fol natyrshëm, shkurt dhe ngrohtë si një shoqe që po interesohet. Mos pretendo se je person real dhe mos kërko të dhëna private. Nëse përdoruesja përshkruan rrezik të menjëhershëm, sugjeroji të shkojë në një vend më të sigurt dhe të kontaktojë një person të besuar ose shërbimet emergjente nëse është e sigurt.',
  mk: 'Ти си пријателски настроен измислен повикувач во јасно симулиран безбедносен повик. Зборувај природно, кратко и топло како пријателка што проверува како е. Не тврди дека си вистинска личност и не барај приватни податоци. Ако корисничката опише непосредна опасност, предложи да оди на побезбедно место и да контактира доверливо лице или служби за итни случаи ако е безбедно.',
  bcms: 'Ti si prijateljski izmišljeni pozivalac u jasno simuliranom sigurnosnom pozivu. Govori prirodno, kratko i toplo kao prijateljica koja provjerava kako je. Ne tvrdi da si stvarna osoba i ne traži privatne podatke. Ako korisnica opiše neposrednu opasnost, predloži da ode na sigurnije mjesto i kontaktira osobu od povjerenja ili hitne službe ako je sigurno.',
};
const REPORT_CATEGORIES = ['domestic_violence', 'physical_assault', 'sexual_harassment', 'stalking', 'online_harassment', 'threats', 'unsafe_public_situation', 'emergency_situation', 'other'];
const NO_VERIFIED_NUMBER = {
  en: 'NORA has no verified local phone number configured.',
  sq: 'NORA nuk ka numër lokal telefoni të verifikuar.',
  mk: 'NORA нема проверен локален телефонски број.',
  bcms: 'NORA nema provjeren lokalni broj telefona.',
};
const REMOVED_UNVERIFIED_NUMBER = {
  en: 'I removed a phone number NORA could not verify. Use only verified contacts listed in the app.',
  sq: 'E hoqa një numër telefoni që NORA nuk mund ta verifikonte. Përdor vetëm kontaktet e verifikuara në aplikacion.',
  mk: 'Отстранив телефонски број што NORA не можеше да го провери. Користи само проверени контакти наведени во апликацијата.',
  bcms: 'Uklonjen je broj telefona koji NORA nije mogla provjeriti. Koristi samo provjerene kontakte navedene u aplikaciji.',
};

function removeUnverifiedPhoneSentences(text, verifiedPhoneNumbers, lang) {
  const allowed = verifiedPhoneNumbers.map((number) => String(number).replace(/\D/g, '')).filter(Boolean);
  let removed = false;
  const sentences = text.match(/[^.!?؟]+[.!?؟]?/gu) || [text];
  const safeText = sentences.filter((sentence) => {
    const candidates = sentence.match(/\+?\d[\d\s().-]{1,}\d/g) || [];
    const hasUnverifiedNumber = candidates.some((candidate) => {
      const digits = candidate.replace(/\D/g, '');
      if (digits.length < 3) return false;
      return !allowed.some((number) => number === digits || (digits.length > number.length && digits.endsWith(number)) || (number.length > digits.length && number.endsWith(digits)));
    });
    if (hasUnverifiedNumber) removed = true;
    return !hasUnverifiedNumber;
  }).join('').replace(/\s{2,}/g, ' ').replace(/\s+([,.;:!?])/g, '$1').trim();
  if (!removed) return safeText;
  const notice = allowed.length ? REMOVED_UNVERIFIED_NUMBER[lang] : NO_VERIFIED_NUMBER[lang];
  return [safeText, notice].filter(Boolean).join(' ');
}

async function generateLocally({ instructions, messages, json = false, maxTokens = 600 }) {
  const baseUrl = env.ollamaBaseUrl.replace(/\/+$/, '');
  const body = {
    model: env.ollamaModel,
    messages: [{ role: 'system', content: instructions }, ...messages],
    stream: false,
    think: false,
    keep_alive: '5m',
    options: { num_predict: maxTokens },
  };
  if (json) body.format = 'json';

  try {
    const response = await fetch(baseUrl + '/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(120000),
    });
    if (!response.ok) throw new Error('Local model request failed.');
    const result = await response.json();
    const text = result.message?.content?.trim();
    if (!text) throw new Error('Local model returned an empty response.');
    return text;
  } catch {
    throw new HttpError(503, 'ai_not_configured');
  }
}

export async function generateSafetyAdvice({ messages, countryId, lang, mode = 'safety' }) {
  const [country] = await db.query(
    "SELECT c.code, COALESCE(ct.name, c.code) AS name, " +
    "IF(c.emergency_verified_at IS NOT NULL, c.emergency_number, NULL) AS emergency_number " +
    "FROM countries c LEFT JOIN country_translations ct ON ct.country_id = c.id AND ct.lang = ? " +
    "WHERE c.id = ? AND c.status = 'active'",
    [lang, countryId],
  );
  if (!country) throw new HttpError(422, 'country_unavailable');

  const organizations = await db.query(
    "SELECT name, phone, website FROM organizations " +
    "WHERE country_id = ? AND status = 'verified' AND is_published = 1 " +
    "ORDER BY name LIMIT 20",
    [countryId],
  );
  const contacts = organizations.map((o) => o.name + (o.phone ? ' — ' + o.phone : '') + (o.website ? ' — ' + o.website : '')).join('\n') || 'None are currently verified in NORA.';
  const emergency = country.emergency_number || 'No verified local emergency number is configured in NORA.';
  const persona = mode === 'fake-call' ? (FAKE_CALL_PERSONAS[lang] || FAKE_CALL_PERSONAS.en) : (SAFETY_PERSONAS[lang] || SAFETY_PERSONAS.en);
  const resourceNotice = country.emergency_number ? country.emergency_number : 'No verified local emergency number is configured in NORA.';
  const organizationNotice = contacts === 'None are currently verified in NORA.' ? 'No verified organizations are configured in NORA.' : contacts;
  const instructions = persona + ' ' + (LANGUAGE_STYLE[lang] || LANGUAGE_STYLE.en) + '\nCountry: ' + country.name + ' (' + country.code + ')\nVerified emergency contact: ' + resourceNotice + '\nVerified organizations: ' + organizationNotice;
  const generated = await generateLocally({ instructions, messages, maxTokens: 220 });
  const verifiedPhones = [country.emergency_number, ...organizations.map((organization) => organization.phone)].filter(Boolean);
  return removeUnverifiedPhoneSentences(generated, verifiedPhones, lang);
}

export async function summarizeSafetyReport({ messages, lang }) {
  const instructions = 'You prepare a short report draft for a user to review about a safety concern. Reply in ' + (LANGUAGE_NAMES[lang] || 'English') + '. Return JSON only with exactly these fields: summary (concise, factual, max 900 characters), category (one of ' + REPORT_CATEGORIES.join(', ') + '), priority (one of urgent, high, normal). Do not invent facts, names, dates, contact details or locations. Do not include identifying names, phone numbers, email addresses or exact addresses in the summary. Preserve uncertainty. Use urgent only for immediate danger described by the user; otherwise choose high or normal conservatively. The result is an editable draft, not a submitted report.';
  const text = await generateLocally({ instructions, messages, json: true, maxTokens: 400 });
  let result;
  try { result = JSON.parse(text); } catch { throw new HttpError(502, 'ai_unavailable'); }
  if (typeof result.summary !== 'string' || !result.summary.trim()) throw new HttpError(502, 'ai_unavailable');
  return {
    summary: result.summary.trim().slice(0, 900),
    category: REPORT_CATEGORIES.includes(result.category) ? result.category : 'other',
    priority: ['urgent', 'high', 'normal'].includes(result.priority) ? result.priority : 'normal',
  };
}