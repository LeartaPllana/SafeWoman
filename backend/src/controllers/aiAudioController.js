import { env } from '../config/env.js';
import { HttpError, invalid } from '../utils/errors.js';

const LANGS = new Set(['sq', 'mk', 'bcms']);
const requireConfig = () => { if (!env.openaiApiKey) throw new HttpError(503, 'ai_not_configured'); };

export async function textToSpeech(req, res) {
  const { consent, text, lang } = req.body || {};
  if (consent !== true) throw invalid({ consent: 'required' });
  if (!LANGS.has(lang) || typeof text !== 'string' || !text.trim() || text.length > 1800) throw invalid({ text: 'invalid' });
  requireConfig();
  let response;
  try {
    response = await fetch('https://api.openai.com/v1/audio/speech', {
      method: 'POST', signal: AbortSignal.timeout(30000),
      headers: { Authorization: `Bearer ${env.openaiApiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: env.openaiTtsModel, voice: 'marin', input: text.trim(), response_format: 'mp3', instructions: `Speak calmly and naturally in ${lang}.` }),
    });
  } catch { throw new HttpError(502, 'ai_audio_unavailable'); }
  if (!response.ok) throw new HttpError(502, 'ai_audio_unavailable');
  res.set('Content-Type', 'audio/mpeg').set('Cache-Control', 'no-store');
  res.send(Buffer.from(await response.arrayBuffer()));
}

export async function speechToText(req, res) {
  if (req.query.consent !== 'true') throw invalid({ consent: 'required' });
  if (!LANGS.has(req.query.lang) || !Buffer.isBuffer(req.body) || req.body.length < 1 || req.body.length > 8 * 1024 * 1024) {
    throw invalid({ audio: 'invalid' });
  }
  const mime = req.headers['content-type']?.split(';')[0];
  if (!['audio/webm', 'audio/mp4', 'audio/wav', 'audio/mpeg'].includes(mime)) throw invalid({ audio: 'invalid' });
  requireConfig();
  const form = new FormData();
  form.append('model', env.openaiTranscriptionModel);
  form.append('language', req.query.lang === 'bcms' ? 'bs' : req.query.lang);
  form.append('file', new Blob([req.body], { type: mime }), `voice.${mime.split('/')[1]}`);
  let response;
  try {
    response = await fetch('https://api.openai.com/v1/audio/transcriptions', {
      method: 'POST', signal: AbortSignal.timeout(30000), headers: { Authorization: `Bearer ${env.openaiApiKey}` }, body: form,
    });
  } catch { throw new HttpError(502, 'ai_audio_unavailable'); }
  if (!response.ok) throw new HttpError(502, 'ai_audio_unavailable');
  const result = await response.json().catch(() => null);
  if (typeof result?.text !== 'string') throw new HttpError(502, 'ai_audio_unavailable');
  res.json({ data: { text: result.text.slice(0, 1600) } });
}
