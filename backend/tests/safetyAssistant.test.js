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

test('hosted AI sends messages to Groq only after provider consent', async () => {
  const restoreDb = mockCountryQueries();
  const originalFetch = globalThis.fetch;
  const originalKey = env.groqApiKey;
  let requests = 0;
  let output;
  env.groqApiKey = 'test-key';
  globalThis.fetch = async (url, init) => {
    requests++;
    assert.equal(url, 'https://api.groq.com/openai/v1/chat/completions');
    assert.equal(init.headers.Authorization, 'Bearer test-key');
    assert.equal(JSON.parse(init.body).messages.at(-1).content, 'Someone sent a threatening message.');
    return Response.json({ choices: [{ message: { content: 'Save the message if it is safe to do so.' } }] });
  };
  try {
    const req = { path: '/ai/chat', body: {
      country_id: 3, lang: 'en', messages: [{ role: 'user', content: 'Someone sent a threatening message.' }],
    } };
    const res = { json(value) { output = value; } };
    await assert.rejects(reply(req, res), { code: 'ai_consent_required' });
    assert.equal(requests, 0);
    await reply({ ...req, body: { ...req.body, provider_consent: true } }, res);
    assert.equal(requests, 1);
    assert.equal(output.data.text, 'Save the message if it is safe to do so.');
  } finally {
    env.groqApiKey = originalKey;
    globalThis.fetch = originalFetch;
    restoreDb();
  }
});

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
    assert.equal(request.options.num_predict, 108);
    assert.equal(request.options.temperature, 0.4);
    assert.match(request.messages[0].content, /vetëm faktet që personi ka dhënë/);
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
test('assistant answers a simple Albanian greeting without calling the model', async () => {
  const restoreDb = mockCountryQueries();
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => { throw new Error('A greeting should skip the model'); };
  try {
    const text = await generateSafetyAdvice({
      messages: [{ role: 'user', content: 'Tung!' }], countryId: 1, lang: 'sq',
    });
    assert.equal(text, 'Tung! Si mund të të ndihmoj?');
  } finally {
    restoreDb();
    globalThis.fetch = originalFetch;
  }
});

test('assistant keeps an exact verified number and rejects an altered number with the same ending', async () => {
  const originalQuery = db.query;
  const originalFetch = globalThis.fetch;
  db.query = async (sql) => sql.includes('FROM countries')
    ? [{ code: 'XK', name: 'Kosova', emergency_number: '123' }] : [];
  globalThis.fetch = async () => Response.json({
    message: { content: 'Call 123 if safe. Alternate contact: 999.123.' },
  });
  try {
    const text = await generateSafetyAdvice({ messages: [{ role: 'user', content: 'help' }], countryId: 1, lang: 'en' });
    assert.match(text, /Call 123 if safe/);
    assert.doesNotMatch(text, /999/);
  } finally {
    db.query = originalQuery;
    globalThis.fetch = originalFetch;
  }
});

test('assistant can answer a short privacy question without guessing a situation or calling the model', async () => {
  const restoreDb = mockCountryQueries();
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => { throw new Error('A simple privacy question should skip the model'); };
  try {
    const text = await generateSafetyAdvice({
      messages: [{ role: 'user', content: 'Si mund ta përshkruaj shkurt situatën pa nda emra?' }],
      countryId: 1, lang: 'sq',
    });
    assert.match(text, /një ose dy fjali/);
  } finally {
    restoreDb();
    globalThis.fetch = originalFetch;
  }
});

test('assistant asks for the app when a first message requests blocking without naming one', async () => {
  const restoreDb = mockCountryQueries();
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => { throw new Error('The clarification should skip the model'); };
  try {
    const text = await generateSafetyAdvice({
      messages: [{ role: 'user', content: 'Kam marrë mesazhe të padashura online. Si mund ta bllokoj personin?' }],
      countryId: 1, lang: 'sq',
    });
    assert.match(text, /^Cilin aplikacion/);
  } finally {
    restoreDb();
    globalThis.fetch = originalFetch;
  }
});

test('assistant drops an unfinished sentence when the model hits the response limit', async () => {
  const restoreDb = mockCountryQueries();
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => Response.json({
    message: { content: 'Which app are you using? Open the' },
    done_reason: 'length',
  });
  try {
    const text = await generateSafetyAdvice({
      messages: [{ role: 'user', content: 'Can you suggest a next step?' }], countryId: 1, lang: 'en',
    });
    assert.equal(text, 'Which app are you using?');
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
test('assistant uses distinct regional languages with existing localized country records', async () => {
  const originalQuery = db.query;
  const originalFetch = globalThis.fetch;
  const countryLanguages = [];
  let systemPrompt;
  db.query = async (sql, params) => {
    if (sql.includes('FROM countries')) {
      countryLanguages.push(params[0]);
      return [{ code: 'XK', name: 'Kosovo', emergency_number: null }];
    }
    return [];
  };
  globalThis.fetch = async (_url, init) => {
    systemPrompt = JSON.parse(init.body).messages[0].content;
    return Response.json({ message: { content: 'Short test reply.' } });
  };
  try {
    for (const [lang, style] of [['bs', /bosanskom/], ['hr', /hrvatskom/], ['sr', /srpskom.*ekavicom/]]) {
      await reply({
        path: '/ai/chat',
        body: { country_id: 3, lang, messages: [{ role: 'user', content: 'A custom question.' }] },
      }, { json() {} });
      assert.match(systemPrompt, style);
    }
    assert.deepEqual(countryLanguages, ['bcms', 'bcms', 'bcms']);
  } finally {
    db.query = originalQuery;
    globalThis.fetch = originalFetch;
  }
});
