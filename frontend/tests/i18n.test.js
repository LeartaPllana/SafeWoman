import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import sq from '../src/i18n/sq.js';
import mk from '../src/i18n/mk.js';
import bcms from '../src/i18n/bcms.js';
import en from '../src/i18n/en.js';

const walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));

test('the four languages have identical keys', () => {
  assert.deepEqual(Object.keys(mk), Object.keys(sq));
  assert.deepEqual(Object.keys(bcms), Object.keys(sq));
  assert.deepEqual(Object.keys(en), Object.keys(sq));
});
test('every literal translation key in the source exists', () => {
  const prefixes = new Set(Object.keys(sq).map((k) => k.split('.')[0]));
  const missing = [];
  for (const file of walk(fileURLToPath(new URL('../src', import.meta.url))).filter((f) => f.endsWith('.jsx'))) {
    for (const [, key] of readFileSync(file, 'utf8').matchAll(/'([a-z]+(?:\.[A-Za-z0-9_]+)+)'/g)) {
      if (prefixes.has(key.split('.')[0]) && !(key in sq)) missing.push(`${key} (${file})`);
    }
  }
  assert.deepEqual(missing, []);
});
test('keys built at runtime exist', () => {
  const dynamic = [
    ...['idle', 'loading', 'ready', 'denied', 'unavailable', 'unsupported'].map((s) => `loc.${s}`),
    ...['prepared', 'opening', 'handed_off', 'cancelled', 'failed', 'unsupported', 'sms', 'copied', 'copy_failed'].map((s) => `msg.state.${s}`),
    ...['pending', 'verified', 'needs_review', 'archived', 'active', 'inactive', 'disabled', 'draft', 'published', 'unpublished'].map((s) => `status.${s}`),
    ...['organization', 'resource', 'service', 'category', 'country'].map((s) => `adm.type.${s}`),
    ...['mom', 'sister', 'friend', 'brother', 'family'].map((s) => `fake.caller.${s}`),
    ...[1, 2, 3, 4, 5].flatMap((n) => [`fake.prompt${n}`, `privacy.${n}`, `safety.${n}`]),
  ];
  assert.deepEqual(dynamic.filter((k) => !(k in sq)), []);
});
