import test from 'node:test';
import assert from 'node:assert/strict';
import { db } from '../src/config/db.js';
import { env } from '../src/config/env.js';
import { generateSafetyAdvice, summarizeSafetyReport } from '../src/services/safetyAssistantService.js';
import { reply } from '../src/controllers/safetyAssistantController.js';

function mockCountryQueries() {
  const originalQuery = db.query;
  db.query = async (sql) => {
    if (sql.includes('FROM countries')) return [{ code: 'XK', name: 'Kosova', emergency_number: null }];
    if (sql.includes('FROM organizations')) return [];
    throw new Error('unexpected query');
  };
  return () => { db.query = originalQuery; };
}

test('assistant uses the local model without a separate accept checkbox', async () => {
  const restoreDb = mockCountryQueries();
  const originalFetch = globalThis.fetch;
  const previousUrl = env.ollamaBaseUrl;
  const previousModel = env.ollamaModel;
  let request;
  let output;
  env.ollamaBaseUrl = 'http://ollama.test:11434';
  env.ollamaModel = 'qwen3:test';
  globalThis.fetch = async (url, init) => {
    assert.equal(url, 'http://ollama.test:11434/api/chat');
    request = JSON.parse(init.body);
    return new Response(JSON.stringify({ message: { role: 'assistant', content: 'Gjej një vend publik të sigurt.' } }), {
      status: 200, headers: { 'Content-Type': 'application/json' },
    });
  };
  try {
    await reply({
      body: { country_id: 3, lang: 'sq', messages: [{ role: 'user', content: 'Nuk ndihem e sigurt.' }] },
      path: '/ai/chat',
    }, { json(value) { output = value; return this; } });
    assert.equal(output.data.text, 'Gjej një vend publik të sigurt.');
    assert.equal(request.model, 'qwen3:test');
    assert.equal(request.messages[0].role, 'system');
    assert.match(request.messages[0].content, /shqip standard/);
    assert.equal(request.messages.at(-1).content, 'Nuk ndihem e sigurt.');
    assert.equal(request.stream, false);
    assert.equal(request.think, false);
  } finally {
    restoreDb();
    globalThis.fetch = originalFetch;
    env.ollamaBaseUrl = previousUrl;
    env.ollamaModel = previousModel;
  }
});

test('assistant removes unverified phone numbers from local model replies', async () => {
  const restoreDb = mockCountryQueries();
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({
    message: { role: 'assistant', content: 'Shko në një vend publik. Numri i policisë është 112.' },
  }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  try {
    const replyText = await generateSafetyAdvice({
      messages: [{ role: 'user', content: 'help' }], countryId: 1, lang: 'sq',
    });
    assert.match(replyText, /vend publik/);
    assert.doesNotMatch(replyText, /112/);
    assert.match(replyText, /numër lokal telefoni të verifikuar/);
  } finally {
    restoreDb();
    globalThis.fetch = originalFetch;
  }
});
test('assistant reports when the local model is unavailable', async () => {
  const restoreDb = mockCountryQueries();
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => { throw new Error('local runtime unavailable'); };
  try {
    await assert.rejects(
      generateSafetyAdvice({ messages: [{ role: 'user', content: 'help' }], countryId: 1, lang: 'sq' }),
      (error) => error.status === 503 && error.code === 'ai_not_configured',
    );
  } finally {
    restoreDb();
    globalThis.fetch = originalFetch;
  }
});

test('report summary is created locally as a draft and is not saved by the assistant service', async () => {
  const originalFetch = globalThis.fetch;
  const previousUrl = env.ollamaBaseUrl;
  const previousModel = env.ollamaModel;
  let request;
  env.ollamaBaseUrl = 'http://ollama.test:11434';
  env.ollamaModel = 'qwen3:test';
  globalThis.fetch = async (_url, init) => {
    request = JSON.parse(init.body);
    return new Response(JSON.stringify({
      message: { role: 'assistant', content: JSON.stringify({ summary: 'The user reports repeated following near work.', category: 'stalking', priority: 'high' }) },
    }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };
  try {
    const draft = await summarizeSafetyReport({ lang: 'en', messages: [
      { role: 'user', content: 'Someone keeps following me after work.' },
      { role: 'assistant', content: 'Move toward a public place and tell someone you trust.' },
    ] });
    assert.equal(draft.category, 'stalking');
    assert.equal(draft.priority, 'high');
    assert.equal(request.model, 'qwen3:test');
    assert.equal(request.format, 'json');
    assert.equal(request.stream, false);
    assert.equal(request.messages.at(-1).content, 'Move toward a public place and tell someone you trust.');
  } finally {
    globalThis.fetch = originalFetch;
    env.ollamaBaseUrl = previousUrl;
    env.ollamaModel = previousModel;
  }
});