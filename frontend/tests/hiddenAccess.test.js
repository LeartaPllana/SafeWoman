import test from 'node:test';
import assert from 'node:assert/strict';
import { createPressController } from '../src/calculator/pressController.js';
import { sanitiseAccess, TRIGGER_KEYS, DEFAULT_ACCESS } from '../src/calculator/accessConfig.js';

function rig(config = DEFAULT_ACCESS) {
  let time = 10000; let next = 0; const timers = new Map(); const log = [];
  const c = createPressController({
    onShort: (k) => log.push(`short:${k}`), onLong: (k) => log.push(`long:${k}`), getConfig: () => config,
    setTimer: (fn, ms) => { timers.set(++next, { fn, at: time + ms }); return next; },
    clearTimer: (id) => timers.delete(id), now: () => time,
  });
  const wait = (ms) => { time += ms; for (const [id, t] of [...timers]) if (t.at <= time) { timers.delete(id); t.fn(); } };
  return { c, log, wait };
}

test('all 16 supported keys trigger on long press, without typing', () => {
  assert.equal(TRIGGER_KEYS.length, 16);
  for (const key of TRIGGER_KEYS) {
    const { c, log, wait } = rig();
    c.down({ key, id: 1 }); wait(1500); c.up({ id: 1 });
    assert.deepEqual(log, [`long:${key}`]);
  }
});
test('release before the threshold is one normal press', () => {
  const { c, log, wait } = rig();
  c.down({ key: '5', id: 1 }); wait(1499); c.up({ id: 1 }); wait(5000);
  assert.deepEqual(log, ['short:5']);
});
test('unconfigured and non-trigger keys never activate', () => {
  for (const key of ['2', 'C', 'DEL', '%']) {
    const { c, log, wait } = rig({ keys: ['1'], duration: 1500 });
    c.down({ key, id: 1 }); wait(4000); c.up({ id: 1 });
    assert.deepEqual(log, [`short:${key}`]);
  }
});
test('pointer cancel and sliding away do nothing at all', () => {
  const a = rig(); a.c.down({ key: '1', id: 1 }); a.c.cancel({ id: 1 }); a.wait(3000); a.c.up({ id: 1 });
  const b = rig(); b.c.down({ key: '1', id: 1, x: 0, y: 0 }); b.c.move({ id: 1, x: 0, y: 40 }); b.wait(3000); b.c.up({ id: 1 });
  assert.deepEqual([...a.log, ...b.log], []);
});
test('duplicate down events are ignored', () => {
  const { c, log } = rig();
  c.down({ key: '7', id: 1 }); c.down({ key: '7', id: 1 }); c.up({ id: 1 }); c.up({ id: 1 });
  assert.deepEqual(log, ['short:7']);
});
test('two-finger rollover types both keys and cannot activate', () => {
  const { c, log, wait } = rig();
  c.down({ key: '1', id: 1 }); c.down({ key: '2', id: 2 }); wait(4000); c.up({ id: 1 }); c.up({ id: 2 });
  assert.deepEqual(log, ['short:1', 'short:2']);
});
test('cooldown stops immediate re-activation', () => {
  const { c, log, wait } = rig();
  c.block(); c.down({ key: '3', id: 1 }); wait(2000); c.up({ id: 1 });
  c.down({ key: '3', id: 2 }); wait(1500);
  assert.deepEqual(log, ['short:3', 'long:3']);
});
test('broken saved settings can never disable access', () => {
  for (const bad of [null, {}, { keys: [] }, { keys: ['x'], duration: 'no', code: 'abc' }]) {
    const cfg = sanitiseAccess(bad);
    assert.equal(cfg.keys.length, 16); assert.equal(cfg.duration, 1500); assert.equal(cfg.code, '');
  }
  assert.equal(sanitiseAccess({ keys: ['1'], duration: 99999 }).duration, 3000);
});
