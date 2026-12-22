import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findBestSplit } from '../../../../lib/algorithms/forest/findBestSplit.js';
import { growTree } from '../../../../lib/algorithms/forest/growTree.js';
import { predictWithTree } from '../../../../lib/algorithms/forest/predictWithForest.js';
import { createRandom } from '../../../../lib/algorithms/random.js';

const FOLLOW_UP = 0;
const AFTERNOON = 1;

// The worked example in docs/11-random-forest.md. Column 0 is 1 for a follow-up,
// and column 1 is 1 in the afternoon.
const SIX_VISITS = [
  { numbers: [0, 0], minutes: 14 },
  { numbers: [0, 1], minutes: 16 },
  { numbers: [0, 0], minutes: 15 },
  { numbers: [1, 1], minutes: 8 },
  { numbers: [1, 0], minutes: 6 },
  { numbers: [1, 1], minutes: 7 },
];

function growWithAllColumns(examples, settings) {
  const columnsToTry = examples[0].numbers.length;
  return growTree(examples, { deepestLevel: 8, smallestLeaf: 1, columnsToTry, ...settings }, createRandom(1));
}

test('asks the question that leaves the two sides most alike', () => {
  const split = findBestSplit(SIX_VISITS, [AFTERNOON, FOLLOW_UP], 1);
  assert.deepEqual(split, { column: FOLLOW_UP, limit: 0, spread: 4 });
});

test('measures the spread of a worse question', () => {
  const split = findBestSplit(SIX_VISITS, [AFTERNOON], 1);
  assert.equal(split.spread.toFixed(2), '97.33');
});

test('finds the best limit in a column of many numbers', () => {
  const examples = [5, 1, 4, 2, 3].map((number) => ({
    numbers: [number],
    minutes: number <= 2 ? 15 : 7,
  }));
  assert.deepEqual(findBestSplit(examples, [0], 1), { column: 0, limit: 2, spread: 0 });
});

test('a tree with one question answers with the average of each side', () => {
  const tree = growWithAllColumns(SIX_VISITS, { deepestLevel: 1 });
  assert.deepEqual(tree, { column: FOLLOW_UP, limit: 0, left: { minutes: 15 }, right: { minutes: 7 } });
  assert.equal(predictWithTree(tree, [0, 1]), 15);
  assert.equal(predictWithTree(tree, [1, 0]), 7);
});

test('tries other columns when the ones it picked cannot divide the visits', () => {
  // Only one visit has a 1 in column 0, so it can never leave two on each side.
  const examples = [
    { numbers: [1, 0], minutes: 15 },
    { numbers: [0, 0], minutes: 15 },
    { numbers: [0, 1], minutes: 7 },
    { numbers: [0, 1], minutes: 7 },
  ];
  for (let seed = 1; seed <= 10; seed += 1) {
    const settings = { deepestLevel: 8, smallestLeaf: 2, columnsToTry: 1 };
    assert.equal(growTree(examples, settings, createRandom(seed * 1000000)).column, 1);
  }
});

test('no question is asked when a side would be too small', () => {
  assert.deepEqual(growWithAllColumns(SIX_VISITS, { smallestLeaf: 4 }), { minutes: 11 });
});

test('no question is asked at the deepest level', () => {
  assert.deepEqual(growWithAllColumns(SIX_VISITS, { deepestLevel: 0 }), { minutes: 11 });
});

test('one visit, or visits that all look the same, give one answer', () => {
  assert.deepEqual(growWithAllColumns([{ numbers: [3], minutes: 9 }]), { minutes: 9 });

  const sameNumbers = [4, 8, 12].map((minutes) => ({ numbers: [1, 1], minutes }));
  assert.deepEqual(growWithAllColumns(sameNumbers), { minutes: 8 });
});
