import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hashPin, isRightPin } from '@/lib/auth/pin';
import { afterWrongPin, minutesToWait } from '@/lib/auth/pinRules';

const NOW = new Date('2026-12-22T10:41:00+05:45');
const minutesFromNow = (minutes) => new Date(NOW.getTime() + minutes * 60_000);

test('only the right PIN matches its hash', async () => {
  const hash = await hashPin('100200');
  assert.equal(await isRightPin('100200', hash), true);
  assert.equal(await isRightPin('100201', hash), false);
});

test('the hash does not show the PIN, and equal PINs look different', async () => {
  const [first, second] = [await hashPin('100200'), await hashPin('100200')];
  assert.doesNotMatch(first, /100200/);
  assert.notEqual(first, second);
});

test('wrong PINs are counted up to four', () => {
  assert.deepEqual(afterWrongPin({ wrongPins: 0 }, NOW), { wrongPins: 1, lockedUntil: null });
  assert.deepEqual(afterWrongPin({ wrongPins: 3 }, NOW), { wrongPins: 4, lockedUntil: null });
});

test('the fifth wrong PIN starts a wait of 5 minutes', () => {
  assert.deepEqual(afterWrongPin({ wrongPins: 4 }, NOW), {
    wrongPins: 0,
    lockedUntil: minutesFromNow(5),
  });
});

test('the wait counts down and ends', () => {
  assert.equal(minutesToWait({ lockedUntil: null }, NOW), 0);
  assert.equal(minutesToWait({ lockedUntil: minutesFromNow(5) }, NOW), 5);
  assert.equal(minutesToWait({ lockedUntil: minutesFromNow(0.5) }, NOW), 1);
  assert.equal(minutesToWait({ lockedUntil: NOW }, NOW), 0);
});
