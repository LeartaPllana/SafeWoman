import test from 'node:test';
import assert from 'node:assert/strict';
import { press, initialState } from '../src/calculator/engine.js';

const run = (keys) => keys.reduce(press, initialState);
const calc = (s) => run([...s.replace(/-/g, '−').replace(/\*/g, '×').replace(/\//g, '÷'), '=']).expr;

test('operations and precedence', () => {
  for (const [input, out] of [['2+3', '5'], ['9-12', '−3'], ['6*7', '42'], ['9/4', '2.25'], ['2+3*4', '14'], ['10-4/2', '8'],
    ['2*3+4*5', '26'], ['0.1+0.2', '0.3'], ['1.5*2', '3'], ['-5+8', '3'], ['6*-2', '−12']]) assert.equal(calc(input), out, input);
});
test('percentage', () => {
  assert.equal(calc('50%'), '0.5');
  assert.equal(calc('200+10%'), '220');
  assert.equal(calc('200-10%'), '180');
  assert.equal(calc('200*10%'), '20');
});
test('clear, delete, divide by zero and recovery', () => {
  assert.equal(run(['1', '2', 'DEL']).expr, '1');
  assert.equal(run(['1', '2', 'C']).expr, '');
  const err = run(['5', '÷', '0', '=']);
  assert.equal(err.error, true);
  assert.equal(press(err, 'DEL').error, false);
});
test('input is kept well formed', () => {
  assert.equal(run(['1', '.', '.', '5']).expr, '1.5');
  assert.equal(run(['.', '5']).expr, '0.5');
  assert.equal(run(['5', '+', '×', '2']).expr, '5×2');
  assert.equal(run(['0', '0', '7']).expr, '7');
  assert.equal(calc('8+'), '8');
});
test('after equals: digit starts again, operator continues, very large results stay usable', () => {
  const done = run(['2', '+', '3', '=']);
  assert.equal(press(done, '9').expr, '9');
  assert.equal(press(press(press(done, '×'), '2'), '=').expr, '10');
  let big = run([...'99999999', '×', ...'99999999', '=']);
  big = ['+', '1', '='].reduce(press, big);
  assert.equal(big.error, false);
  let tiny = run([...'1', '÷', ...'100000000', '=']);
  tiny = ['×', '2', '='].reduce(press, tiny);
  assert.equal(tiny.error, false);
});
