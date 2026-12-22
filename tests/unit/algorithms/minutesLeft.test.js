import assert from 'node:assert/strict';
import { test } from 'node:test';
import { listMinutesLeft } from '../../../lib/algorithms/minutesLeft.js';
import { chooseVisitRatios } from '../../../lib/algorithms/visitRatios.js';

test('only past cases that took longer can say how much is left', () => {
  assert.deepEqual(listMinutesLeft([5, 8, 12, 20], 10), [2, 10]);
});

test('something longer than every past case still needs a little time', () => {
  assert.deepEqual(listMinutesLeft([5, 8], 10), [2]);
});

test('an appointment later than every past one is not coming', () => {
  assert.deepEqual(listMinutesLeft([-5, 3], 10, Infinity), [Infinity]);
});

test('made-up ratios are used until there are 20 real ones', () => {
  const nineteen = Array(19).fill(1);
  const twenty = Array(20).fill(1);
  assert.notEqual(chooseVisitRatios(nineteen), nineteen);
  assert.equal(chooseVisitRatios(twenty), twenty);
});

test('made-up ratios average 1 and spread by about 45%', () => {
  const ratios = chooseVisitRatios([]);
  const average = ratios.reduce((sum, ratio) => sum + ratio, 0) / ratios.length;
  const variance = ratios.reduce((sum, ratio) => sum + (ratio - average) ** 2, 0) / ratios.length;
  assert.ok(Math.abs(average - 1) < 0.01);
  assert.ok(Math.abs(Math.sqrt(variance) - 0.45) < 0.03);
});
