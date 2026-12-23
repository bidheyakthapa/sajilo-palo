import assert from 'node:assert/strict';
import { test } from 'node:test';
import { keepSteady } from '../../../lib/algorithms/keepSteady.js';
import { at } from './helpers.js';

const shown = { from: at('11:00'), to: at('11:15') };
const fresh = { from: at('11:05'), to: at('11:20') };

/** 100 start times, of which this many are inside the shown range. */
function makeTimes(inside) {
  return Array.from({ length: 100 }, (_, index) => at(index < inside ? '11:10' : '11:18'));
}

test('someone who just joined gets the new range', () => {
  assert.equal(keepSteady(undefined, fresh, makeTimes(100)), fresh);
});

test('the shown range stays while it holds 70% of the plays', () => {
  assert.equal(keepSteady(shown, fresh, makeTimes(70)), shown);
  assert.equal(keepSteady(shown, fresh, makeTimes(69)), fresh);
});

test('a range that has become much shorter is shown, even when the old one was right', () => {
  const oneMarkShorter = { from: at('11:05'), to: at('11:15') };
  const twoMarksShorter = { from: at('11:05'), to: at('11:10') };
  assert.equal(keepSteady(shown, oneMarkShorter, makeTimes(100)), shown);
  assert.equal(keepSteady(shown, twoMarksShorter, makeTimes(100)), twoMarksShorter);
});
