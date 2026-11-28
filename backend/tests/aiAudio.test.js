import test from 'node:test';
import assert from 'node:assert/strict';
import { env } from '../src/config/env.js';
import { speechToText, textToSpeech } from '../src/controllers/aiAudioController.js';

test('voice endpoints require explicit consent', async () => {
  await assert.rejects(textToSpeech({ body: { consent: false } }, {}), (error) => error.status === 422 && error.fields.consent === 'required');
  await assert.rejects(speechToText({ query: { consent: 'false' } }, {}), (error) => error.status === 422 && error.fields.consent === 'required');
});

test('voice endpoints report missing backend key and never return mock audio', async () => {
  const previous = env.openaiApiKey;
  env.openaiApiKey = '';
  try {
    await assert.rejects(textToSpeech({ body: { consent: true, lang: 'sq', text: 'Përshëndetje' } }, {}), (error) => error.status === 503 && error.code === 'ai_not_configured');
    await assert.rejects(speechToText({ query: { consent: 'true', lang: 'sq' }, headers: { 'content-type': 'audio/webm' }, body: Buffer.from('voice') }, {}), (error) => error.status === 503 && error.code === 'ai_not_configured');
  } finally { env.openaiApiKey = previous; }
});
