import { generateSafetyAdvice, summarizeSafetyReport } from '../services/safetyAssistantService.js';
import { env } from '../config/env.js';
import { HttpError, invalid } from '../utils/errors.js';

const LANGS = new Set(['en', 'sq', 'mk', 'bcms', 'bs', 'hr', 'sr']);

export function readMessages(body) {
  if (!body || typeof body !== 'object') throw invalid({ messages: 'invalid' });

  if (!LANGS.has(body.lang)) throw invalid({ lang: 'invalid' });
  if (!Array.isArray(body.messages) || body.messages.length < 1 || body.messages.length > 12) {
    throw invalid({ messages: 'invalid' });
  }
  const messages = body.messages.map((message) => {
    if (!message || !['user', 'assistant'].includes(message.role) || typeof message.content !== 'string') {
      throw invalid({ messages: 'invalid' });
    }
    const content = message.content.trim();
    const maxLength = message.role === 'user' ? 1600 : 6000;
    if (!content || content.length > maxLength) throw invalid({ messages: 'invalid' });
    return { role: message.role, content };
  });
  return messages;
}

export async function reply(req, res) {
  const body = req.body;
  const messages = readMessages(body);
  if (env.groqApiKey && body.provider_consent !== true) throw new HttpError(403, 'ai_consent_required');
  if (!Number.isInteger(body.country_id) || body.country_id <= 0) throw invalid({ country_id: 'required' });
  if (messages.at(-1).role !== 'user') throw invalid({ messages: 'invalid' });
  const text = await generateSafetyAdvice({ messages, countryId: body.country_id, lang: body.lang, mode: req.path.endsWith('/fake-call') ? 'fake-call' : 'safety' });
  res.json({ data: { text } });
}

export async function summarize(req, res) {
  const body = req.body;
  const messages = readMessages(body);
  if (env.groqApiKey && body.provider_consent !== true) throw new HttpError(403, 'ai_consent_required');
  if (messages.at(-1).role !== 'assistant') throw invalid({ messages: 'invalid' });
  res.json({ data: await summarizeSafetyReport({ messages, lang: body.lang }) });
}
