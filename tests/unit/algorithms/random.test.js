import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRandom } from '../../../lib/algorithms/random.js';

function takeNumbers(seed, count) {
  const random = createRandom(seed);
  return Array.from({ length: count }, random);
}

test('the same seed gives the same numbers, and another seed does not', () => {
  assert.deepEqual(takeNumbers(7, 5), takeNumbers(7, 5));
  assert.notDeepEqual(takeNumbers(7, 5), takeNumbers(8, 5));
});

test('refuses a seed that would give bad numbers', () => {
  for (const seed of [0, -1, 1.5, 2147483647, NaN, '5', undefined]) {
    assert.throws(() => createRandom(seed), /whole number from 1 to 2147483646/);
  }
  assert.ok(createRandom(2147483646)() < 1);
});

test('the numbers are spread evenly between 0 and 1', () => {
  const numbers = takeNumbers(1, 10000);
  assert.ok(numbers.every((number) => number > 0 && number < 1));

  for (let part = 0; part < 10; part += 1) {
    const inPart = numbers.filter((number) => Math.floor(number * 10) === part).length;
    assert.ok(inPart > 900 && inPart < 1100, `part ${part} has ${inPart}`);
  }
});
