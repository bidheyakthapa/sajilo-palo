import assert from 'node:assert/strict';
import { test } from 'node:test';
import { listFreeTimes } from '../../../lib/algorithms/freeTimes.js';
import { at } from './helpers.js';

const EARLY = at('07:00');

/** A short morning with four times: 10:00, 10:15, 10:30 and 10:45. */
function makeDay(changes) {
  return {
    startsAt: at('10:00'),
    endsAt: at('11:00'),
    slotMinutes: 15,
    dailyLimit: 24,
    breaks: [],
    taken: [],
    ...changes,
  };
}

const times = (...clocks) => clocks.map(at);

test('an empty day is cut into equal times, and the last one ends before the doctor goes', () => {
  assert.deepEqual(
    listFreeTimes(makeDay(), EARLY),
    times('10:00', '10:15', '10:30', '10:45'),
  );
  const shorter = makeDay({ endsAt: at('10:50') });
  assert.deepEqual(listFreeTimes(shorter, EARLY), times('10:00', '10:15', '10:30'));
});

test('a time that someone has is not free', () => {
  const day = makeDay({ taken: times('10:15') });
  assert.deepEqual(listFreeTimes(day, EARLY), times('10:00', '10:30', '10:45'));
});

test('an appointment between two times takes both', () => {
  const day = makeDay({ taken: times('10:20') });
  assert.deepEqual(listFreeTimes(day, EARLY), times('10:00', '10:45'));
});

test('a time that touches a break is not free, but the one that starts as it ends is', () => {
  const tea = { startsAt: at('10:10'), endsAt: at('10:30') };
  assert.deepEqual(listFreeTimes(makeDay({ breaks: [tea] }), EARLY), times('10:30', '10:45'));
});

test('a full day has no free time, even when the clock has room', () => {
  const day = makeDay({ dailyLimit: 2, taken: times('10:00', '10:15') });
  assert.deepEqual(listFreeTimes(day, EARLY), []);
});

test('a time that has passed or begins now is not free', () => {
  assert.deepEqual(listFreeTimes(makeDay(), at('10:30')), times('10:45'));
  assert.deepEqual(listFreeTimes(makeDay(), at('10:45')), []);
});
