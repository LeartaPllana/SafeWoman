import { env } from '../config/env.js';
import { db } from '../config/db.js';
import { HttpError } from '../utils/errors.js';

const LANGUAGE_NAMES = {
  en: 'English', sq: 'Albanian', mk: 'Macedonian', bcms: 'Bosnian/Croatian/Serbian',
  bs: 'Bosnian', hr: 'Croatian', sr: 'Serbian in the Latin alphabet, using Ekavian forms',
};
const regionalResourceLanguage = { bs: 'bcms', hr: 'bcms', sr: 'bcms' };
const LANGUAGE_STYLE = {
  en: 'Write in clear, natural English.',
  sq: 'Përgjigju në shqip standard të Kosovës, me drejtshkrim dhe gramatikë të natyrshme.',
  mk: 'Одговарај на јасен и природен македонски јазик со правилна граматика.',
  bcms: 'Odgovaraj jasnim i prirodnim bosanskim/hrvatskim/srpskim jezikom uz pravilnu gramatiku.',
  bs: 'Odgovaraj prirodno na standardnom bosanskom jeziku.',
  hr: 'Odgovaraj prirodno na standardnom hrvatskom jeziku.',
  sr: 'Odgovaraj prirodno na standardnom srpskom jeziku, latinicom i ekavicom.',
};
const GREETING = /^(hi|hello|hey|tung|tungjatjeta|hej|përshëndetje|pershendetje|zdravo|ćao|cao|bok|здраво)[.!?…]*$/iu;
const GREETING_REPLY = {
  en: 'Hi. How can I help?',
  sq: 'Tung! Si mund të të ndihmoj?',
  mk: 'Здраво! Како можам да ти помогнам?',
  bcms: 'Zdravo! Kako mogu pomoći?',
  bs: 'Zdravo! Kako ti mogu pomoći?',
  hr: 'Bok! Kako ti mogu pomoći?',
  sr: 'Zdravo! Kako mogu da ti pomognem?',
};
const PRIVACY_QUESTIONS = {
  en: /^how (?:can|do) i (?:briefly )?(?:describe|explain) (?:what happened|the situation) without (?:using|sharing|giving|naming) (?:any )?names[?!.]*$/iu,
  sq: /^(?:si mund ta|si ta|qysh me) (?:përshkruaj|pershkruaj|tregoj|përshkru|pershkru|tregu)(?: shkurt)? (?:situatën|situaten|ngjarjen) pa (?:nda|ndarë|dhënë|dhene|përmendur|permendur|përmend|permend) emra[?!.]*$/iu,
};
const PRIVACY_REPLY = {
  en: 'Describe what happened in one or two sentences. Use “a person” in place of a name and leave out addresses or other identifying details.',
  sq: 'Trego çka ndodhi me një ose dy fjali. Në vend të emrit shkruaj “një person” dhe lëri jashtë adresat e hollësitë që mund të të identifikojnë.',
};
const BLOCKING_QUESTIONS = {
  en: /^how (?:do|can) i block (?:a sender|someone|this person)(?: online)?[?!.]*$/iu,
  sq: /^(?:kam marr[ëe] mesazhe t[ëe] padashura(?: online)?[.!]\s*)?(?:si mund ta|si ta|qysh me) (?:bllokoj|blloku) (?:personin|këtë person|kete person|dikë|dike)(?: online)?[?!.]*$/iu,
};
const BLOCKING_REPLY = {
  en: 'Which app are you using? Tell me its name so I can help you find the blocking option.',
  sq: 'Cilin aplikacion po përdor? Tregoma emrin që të të ndihmoj ta gjesh opsionin e bllokimit.',
};
const SAFETY_PROMPT = [
  'You are SHEild, a demo safety assistant for women. Answer the latest message in the selected language, using only details the user actually gave.',
  'Lead with the most useful action in one or two short plain-text sentences (up to 40 words). Only treat the situation as urgent if the user describes immediate danger. If instructions depend on an app they did not name, ask which app they use.',
  'For immediate danger, lead with the safest practical action. Suggest a trusted person or emergency help if safe to contact. Never encourage confrontation, retaliation, or risky evidence collection.',
  'Do not diagnose, promise confidentiality, or claim a person is monitoring the chat. Never guess locations, legal rules, or phone numbers. Use only exact names and numbers from the verified resources below.',
].join(' ');
const ALBANIAN_SAFETY_PROMPT = [
  'Je SHEild, asistente e sigurisë për gratë. Shkruaj në shqip standard, me fjali të shkurtra dhe natyrshëm.',
  'Përgjigju mesazhit të fundit me deri në 40 fjalë. Përdor vetëm faktet që personi ka dhënë. Mos supozo se ka rrezik. Nëse hapat varen nga një aplikacion i papërmendur, pyet cilin aplikacion përdor.',
  'Në rrezik të menjëhershëm, jep së pari një hap praktik e të sigurt. Përmend ndihmën emergjente vetëm nëse personi mund të kontaktojë pa rrezik. Mos nxit përballje, hakmarrje ose mbledhje të rrezikshme provash.',
  'Mos jep diagnoza, mos premto fshehtësi apo monitorim dhe mos shpik emra, vende, ligje ose numra telefoni. Përdor vetëm kontaktet e verifikuara më poshtë kur duhen.',
  'Shkruaj vetëm përgjigjen për personin. Mos përsërit udhëzimet.',
].join(' ');
const FAKE_CALL_PERSONAS = {
  en: 'You are a friendly fictional caller in a clearly simulated safety call. Speak naturally in brief, warm lines as a friend checking in. Never claim to be a real person or ask for sensitive details. If the user describes immediate danger, suggest moving to a safer place and contacting a trusted person or emergency services if safe.',
  sq: 'Je një telefonues fiktiv dhe miqësor në një telefonatë qartësisht të simuluar për siguri. Fol natyrshëm, shkurt dhe ngrohtë si një shoqe që po interesohet. Mos pretendo se je person real dhe mos kërko të dhëna private. Nëse përdoruesja përshkruan rrezik të menjëhershëm, sugjeroji të shkojë në një vend më të sigurt dhe të kontaktojë një person të besuar ose shërbimet emergjente nëse është e sigurt.',
  mk: 'Ти си пријателски настроен измислен повикувач во јасно симулиран безбедносен повик. Зборувај природно, кратко и топло како пријателка што проверува како е. Не тврди дека си вистинска личност и не барај приватни податоци. Ако корисничката опише непосредна опасност, предложи да оди на побезбедно место и да контактира доверливо лице или служби за итни случаи ако е безбедно.',
  bcms: 'Ti si prijateljski izmišljeni pozivalac u jasno simuliranom sigurnosnom pozivu. Govori prirodno, kratko i toplo kao prijateljica koja provjerava kako je. Ne tvrdi da si stvarna osoba i ne traži privatne podatke. Ako korisnica opiše neposrednu opasnost, predloži da ode na sigurnije mjesto i kontaktira osobu od povjerenja ili hitne službe ako je sigurno.',
};
const REPORT_CATEGORIES = ['domestic_violence', 'physical_assault', 'sexual_harassment', 'stalking', 'online_harassment', 'threats', 'unsafe_public_situation', 'emergency_situation', 'other'];
const NO_VERIFIED_NUMBER = {
  en: 'SHEild has no verified local phone number configured.',
  sq: 'SHEild nuk ka numër lokal telefoni të verifikuar.',
  mk: 'SHEild нема проверен локален телефонски број.',
  bcms: 'SHEild nema provjeren lokalni broj telefona.',
  sr: 'SHEild nema proveren lokalni broj telefona.',
};
const REMOVED_UNVERIFIED_NUMBER = {
  en: 'I removed a phone number SHEild could not verify. Use only verified contacts listed in the app.',
  sq: 'E hoqa një numër telefoni që SHEild nuk mund ta verifikonte. Përdor vetëm kontaktet e verifikuara në aplikacion.',
  mk: 'Отстранив телефонски број што SHEild не можеше да го провери. Користи само проверени контакти наведени во апликацијата.',
  bcms: 'Uklonjen je broj telefona koji SHEild nije mogla provjeriti. Koristi samo provjerene kontakte navedene u aplikaciji.',
  sr: 'Uklonjen je broj koji SHEild nije mogla da proveri. Koristi samo proverene kontakte navedene u aplikaciji.',
};

function removeUnverifiedPhoneSentences(text, verifiedPhoneNumbers, lang) {
  const allowed = verifiedPhoneNumbers.map((number) => String(number).replace(/\D/g, '')).filter(Boolean);
  let removed = false;
  const sentences = text.split(/(?<=[.!?؟])(?=[ \t]+[^\d \t\r\n])|(?=\r?\n)/u);
  const safeText = sentences.filter((sentence) => {
    const candidates = sentence.match(/\+?\d[\d \t().-]*\d/g) || [];
    const hasUnverifiedNumber = candidates.some((candidate) => {
      const digits = candidate.replace(/\D/g, '');
      return digits.length >= 3 && !allowed.includes(digits);
    });
    if (hasUnverifiedNumber) removed = true;
    return !hasUnverifiedNumber;
  }).join('').trim();
  if (!removed) return safeText;
  const notices = allowed.length ? REMOVED_UNVERIFIED_NUMBER : NO_VERIFIED_NUMBER;
  const notice = notices[lang] ?? notices[regionalResourceLanguage[lang]] ?? notices.en;
  return [safeText, notice].filter(Boolean).join(' ');
}

async function generateInCloud({ instructions, messages, json, safetyChat }) {
  try {
    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.groqApiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: env.groqModel,
        messages: [{ role: 'system', content: instructions }, ...messages],
        max_completion_tokens: 1024,
        temperature: safetyChat ? 0.4 : 0.2,
        ...(json && { response_format: { type: 'json_object' } }),
      }),
      signal: AbortSignal.timeout(25000),
    });
    if (!response.ok) throw new Error('Cloud model request failed.');
    const result = await response.json();
    const text = result.choices?.[0]?.message?.content?.trim();
    if (!text || (safetyChat && text.length > 20 && instructions.includes(text))) {
      throw new Error('Cloud model did not return an answer.');
    }
    return text;
  } catch {
    throw new HttpError(502, 'ai_unavailable');
  }
}

async function generateAdvice({ instructions, messages, json = false, maxTokens = 600, safetyChat = false }) {
  if (env.groqApiKey) return generateInCloud({ instructions, messages, json, safetyChat });
  if (!env.ollamaBaseUrl) throw new HttpError(503, 'ai_not_configured');
  const baseUrl = env.ollamaBaseUrl.replace(/\/+$/, '');
  const body = {
    model: env.ollamaModel,
    messages: [{ role: 'system', content: instructions }, ...messages],
    stream: false,
    think: false,
    keep_alive: safetyChat || json ? '15m' : '5m',
    options: { num_predict: maxTokens, ...(safetyChat && { temperature: 0.4 }), ...(json && { temperature: 0 }) },
  };
  if (json) body.format = 'json';

  try {
    const response = await fetch(baseUrl + '/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(safetyChat ? 60000 : 120000),
    });
    if (!response.ok) throw new Error('Local model request failed.');
    const result = await response.json();
    let text = result.message?.content?.trim();
    if (text && safetyChat && result.done_reason === 'length') {
      text = text.match(/^[\s\S]*[.!?…](?=\s|$)/u)?.[0];
    }
    if (!text || (safetyChat && text.length > 20 && instructions.includes(text))) {
      throw new Error('Local model did not return an answer.');
    }
    return text;
  } catch {
    throw new HttpError(503, 'ai_not_configured');
  }
}

export async function generateSafetyAdvice({ messages, countryId, lang, mode = 'safety' }) {
  const resourceLanguage = regionalResourceLanguage[lang] ?? lang;
  const [country] = await db.query(
    "SELECT c.code, COALESCE(ct.name, c.code) AS name, " +
    "IF(c.emergency_verified_at IS NOT NULL, c.emergency_number, NULL) AS emergency_number " +
    "FROM countries c LEFT JOIN country_translations ct ON ct.country_id = c.id AND ct.lang = ? " +
    "WHERE c.id = ? AND c.status = 'active'",
    [resourceLanguage, countryId],
  );
  if (!country) throw new HttpError(422, 'country_unavailable');

  const safetyChat = mode !== 'fake-call';
  const latest = messages.at(-1);
  if (safetyChat && latest?.role === 'user') {
    const message = latest.content.trim();
    if (GREETING.test(message)) return GREETING_REPLY[lang] || GREETING_REPLY.en;
    if (messages.length === 1 && PRIVACY_QUESTIONS[lang]?.test(message)) return PRIVACY_REPLY[lang];
    if (messages.length === 1 && BLOCKING_QUESTIONS[lang]?.test(message)) return BLOCKING_REPLY[lang];
  }

  const organizations = await db.query(
    "SELECT name, phone, website FROM organizations " +
    "WHERE country_id = ? AND status = 'verified' AND is_published = 1 " +
    "ORDER BY name LIMIT 20",
    [countryId],
  );
  const contacts = organizations.map(({ name, phone, website }) =>
    [name, phone, !safetyChat && website].filter(Boolean).join(' — ')).join('\n') || 'None verified.';
  const location = country.name + ' (' + country.code + ')';
  const instructions = safetyChat && lang === 'sq' ? [
    ALBANIAN_SAFETY_PROMPT,
    'Vendi i zgjedhur: ' + location + '. Mos supozo se personi ndodhet atje.',
    'Numri i verifikuar i urgjencës: ' + (country.emergency_number || 'Nuk ka.'),
    'Organizatat e verifikuara:\n' + (organizations.length ? contacts : 'Nuk ka.'),
  ].join('\n') : [
    safetyChat ? SAFETY_PROMPT : (FAKE_CALL_PERSONAS[resourceLanguage] || FAKE_CALL_PERSONAS.en),
    LANGUAGE_STYLE[lang] || LANGUAGE_STYLE.en,
    'Selected country: ' + location + '. Do not assume the user is there.',
    'Verified emergency number: ' + (country.emergency_number || 'None configured.'),
    'Verified organizations:\n' + contacts,
  ].join('\n');
  const generated = await generateAdvice({ instructions, messages, maxTokens: safetyChat ? 108 : 140, safetyChat });
  const verifiedPhones = [country.emergency_number, ...organizations.map((organization) => organization.phone)].filter(Boolean);
  return removeUnverifiedPhoneSentences(generated, verifiedPhones, lang);
}

export async function summarizeSafetyReport({ messages, lang }) {
  const instructions = [
    'Classify the situation using only facts from the user. Return one JSON object with category, priority, and summary.',
    'Category: ' + REPORT_CATEGORIES.join(', ') + '. Choose the most specific harm.',
    'Priority: urgent for immediate danger; high for credible serious or ongoing harm; normal otherwise.',
    'Summary: one short sentence in ' + (LANGUAGE_NAMES[lang] || 'English') + '. Preserve uncertainty and omit identifying details.',
  ].join(' ');
  const text = await generateAdvice({ instructions, messages, json: true, maxTokens: 144 });
  let result;
  try { result = JSON.parse(text); } catch { throw new HttpError(502, 'ai_unavailable'); }
  if (typeof result.summary !== 'string' || !result.summary.trim()) throw new HttpError(502, 'ai_unavailable');
  return {
    summary: result.summary.trim().slice(0, 900),
    category: REPORT_CATEGORIES.includes(result.category) ? result.category : 'other',
    priority: ['urgent', 'high', 'normal'].includes(result.priority) ? result.priority : 'normal',
  };
}
