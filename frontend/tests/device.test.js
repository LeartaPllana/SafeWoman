import test from 'node:test';
import assert from 'node:assert/strict';
import { requestPosition, shareText, copyText, buildMessage } from '../src/lib/location.js';
import { telHref, smsHref, isValidPhone } from '../src/lib/phone.js';
import { upsertContact, removeContact } from '../src/private/contacts.js';

const geo = (code) => ({ getCurrentPosition: (ok, fail) => (code ? fail({ code }) : ok({ coords: { latitude: 1.5, longitude: 2.5, accuracy: 12.4 }, timestamp: 5 })) });

test('location: granted, denied, unavailable, timeout, unsupported', async () => {
  assert.equal((await requestPosition(geo(0))).position.accuracy, 12);
  assert.deepEqual(await requestPosition(geo(1)), { status: 'denied', position: null });
  assert.equal((await requestPosition(geo(2))).status, 'unavailable');
  assert.equal((await requestPosition(geo(3))).status, 'unavailable');
  assert.equal((await requestPosition(null)).status, 'unsupported');
});
test('location link is included only with a position and consent', () => {
  const p = { lat: 1.5, lng: 2.5 };
  assert.match(buildMessage('help', p, true), /1\.500000,2\.500000/);
  assert.equal(buildMessage('help', p, false), 'help');
  assert.equal(buildMessage('help', null, true), 'help');
});
test('sharing outcomes are reported honestly', async () => {
  assert.equal(await shareText('x', {}), 'unsupported');
  assert.equal(await shareText('x', { share: async () => {} }), 'handed_off');
  assert.equal(await shareText('x', { share: async () => { throw Object.assign(new Error(), { name: 'AbortError' }); } }), 'cancelled');
  assert.equal(await shareText('x', { share: async () => { throw new Error(); } }), 'failed');
  assert.equal(await copyText('x', {}), false);
});
test('tel and sms links', () => {
  assert.equal(telHref('+000 (11) 222-333'), 'tel:+00011222333');
  assert.equal(smsHref('+000 111', 'a b&c'), 'sms:+000111?&body=a%20b%26c');
  assert.equal(isValidPhone('abc'), false);
});
test('trusted contacts add, edit, delete, validate', () => {
  let list = upsertContact([], { name: 'Test', phone: '000 111 222' });
  assert.equal(list.length, 1);
  list = upsertContact(list, { ...list[0], name: 'Edited' });
  assert.deepEqual([list.length, list[0].name], [1, 'Edited']);
  assert.equal(upsertContact(list, { name: '', phone: '000111' }), null);
  assert.equal(removeContact(list, list[0].id).length, 0);
});
