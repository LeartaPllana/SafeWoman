import test from 'node:test';
import assert from 'node:assert/strict';
import { validate, passwordProblem, parseId } from '../src/utils/validate.js';
import { pickLang } from '../src/utils/visibility.js';

test('drops undeclared fields', () => {
  assert.deepEqual(validate({ name: ' A ', status: 'verified' }, { name: { type: 'string' } }), { name: 'A' });
});
test('rejects dangerous URL schemes and bad phone numbers', () => {
  assert.throws(() => validate({ u: 'javascript:alert(1)' }, { u: { type: 'url' } }));
  assert.throws(() => validate({ p: '123;DROP' }, { p: { type: 'phone' } }));
  assert.equal(validate({ p: '+000 00 000 000' }, { p: { type: 'phone' } }).p, '+000 00 000 000');
});
test('password policy and ids', () => {
  assert.ok(passwordProblem('short1'));
  assert.ok(passwordProblem('onlyletterslong'));
  assert.equal(passwordProblem('long-enough-123'), null);
  assert.throws(() => parseId('1 OR 1=1'));
});
test('language fallback goes to Albanian', () => {
  assert.equal(pickLang([{ lang: 'mk' }, { lang: 'sq' }], 'bcms').lang, 'sq');
});
