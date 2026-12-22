import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRandom } from '../../../lib/algorithms/random.js';
import { checkPromise } from '../../../scripts/simulator/checkPromise.js';
import { DAYS_WITH_BOOKINGS, DAYS_WITHOUT_BOOKINGS } from '../../../scripts/simulator/hospital.js';
import { makeDay } from '../../../scripts/simulator/makeDay.js';
import { makeSeed } from '../../../scripts/simulator/makeSeed.js';
import { lineMethods, ourMethod } from '../../../scripts/simulator/methods.js';
import { playDay } from '../../../scripts/simulator/playDay.js';
import { average } from '../../../scripts/simulator/statistics.js';

const [, , busyDay] = DAYS_WITH_BOOKINGS;

test('the same seed makes the same day', () => {
  assert.deepEqual(makeDay(busyDay, 1, 5), makeDay(busyDay, 1, 5));
  assert.notDeepEqual(makeDay(busyDay, 1, 5), makeDay(busyDay, 1, 6));
});

test('seeds 1 and 2 share no days', () => {
  const makeDays = (seed) =>
    Array.from({ length: 300 }, (_, number) => JSON.stringify(makeDay(busyDay, seed, number).patients));
  const daysOfSeedOne = new Set(makeDays(1));
  assert.equal(daysOfSeedOne.size, 300);
  assert.ok(makeDays(2).every((day) => !daysOfSeedOne.has(day)));
});

test('days 1 and 2 differ from the start, and neither repeats the other later', () => {
  const [dayOne, dayTwo] = [1, 2].map((number) => {
    const random = createRandom(makeSeed(1, 'Busy', number, 'day'));
    return Array.from({ length: 2000 }, random);
  });
  assert.ok(Math.abs(dayOne[0] - dayTwo[0]) > 0.01);

  const numbersOfDayOne = new Set(dayOne);
  assert.ok(dayTwo.every((number) => !numbersOfDayOne.has(number)));
});

test('every method sees the same people on the same day', () => {
  const day = makeDay(DAYS_WITHOUT_BOOKINGS[2], 1, 5);
  const [first, ...others] = lineMethods.map((method) => {
    const seen = playDay(day, method).filter(({ startedAt }) => startedAt !== null);
    return seen.map(({ id }) => id).sort((a, b) => a - b);
  });
  assert.ok(first.length > 30);
  for (const ids of others) assert.deepEqual(ids, first);
});

test('at the end of the day, nobody is left waiting', () => {
  const missedTwice = (stop) => stop.visit.missedCalls === 2;
  const stops = playDay(makeDay(busyDay, 1, 5), ourMethod);
  assert.ok(stops.every((stop) => stop.startedAt !== null || missedTwice(stop)));
});

test('today can differ from what the hospital expects', () => {
  const usual = makeDay(busyDay, 1, 5);
  const slow = makeDay(busyDay, 1, 5, { visitLength: 1.15 });
  assert.deepEqual(slow.patients, usual.patients);
  assert.deepEqual(slow.paces, [1.15, 1.15, 1.15]);

  const nobodyComes = makeDay(busyDay, 1, 5, { missedCallShare: 1 });
  assert.ok(nobodyComes.patients.every(({ visits }) => visits[0].missedCalls === 2));
});

test('the real start is inside the range about 80% of the time', () => {
  const guesses = checkPromise(busyDay, 60, 1);
  const share = average(guesses.map(({ isInside }) => Number(isInside)));
  const shownShare = average(guesses.map(({ isInsideShown }) => Number(isInsideShown)));
  assert.ok(share > 0.7 && share < 0.9, `${Math.round(share * 100)}% before rounding`);
  assert.ok(shownShare > 0.75, `${Math.round(shownShare * 100)}% shown`);
});
