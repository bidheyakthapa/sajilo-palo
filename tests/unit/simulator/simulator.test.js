import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkPromise } from '../../../scripts/simulator/checkPromise.js';
import { DAYS_WITH_BOOKINGS, DAYS_WITHOUT_BOOKINGS } from '../../../scripts/simulator/hospital.js';
import { makeDay } from '../../../scripts/simulator/makeDay.js';
import { lineMethods, ourMethod } from '../../../scripts/simulator/methods.js';
import { playDay } from '../../../scripts/simulator/playDay.js';
import { average } from '../../../scripts/simulator/statistics.js';

const [, , busyDay] = DAYS_WITH_BOOKINGS;

test('the same seed makes the same day', () => {
  assert.deepEqual(makeDay(busyDay, 5), makeDay(busyDay, 5));
  assert.notDeepEqual(makeDay(busyDay, 5), makeDay(busyDay, 6));
});

test('every method sees the same people on the same day', () => {
  const day = makeDay(DAYS_WITHOUT_BOOKINGS[2], 5);
  const [first, ...others] = lineMethods.map((method) => {
    const seen = playDay(day, method).filter(({ startedAt }) => startedAt !== null);
    return seen.map(({ id }) => id).sort((a, b) => a - b);
  });
  assert.ok(first.length > 30);
  for (const ids of others) assert.deepEqual(ids, first);
});

test('at the end of the day, nobody is left waiting', () => {
  const missedTwice = (stop) => stop.visit.missedCalls === 2;
  const stops = playDay(makeDay(busyDay, 5), ourMethod);
  assert.ok(stops.every((stop) => stop.startedAt !== null || missedTwice(stop)));
});

test('the real start is inside the range about 80% of the time', () => {
  const guesses = checkPromise(busyDay, 60, 1);
  const share = average(guesses.map(({ isInside }) => Number(isInside)));
  const shownShare = average(guesses.map(({ isInsideShown }) => Number(isInsideShown)));
  assert.ok(share > 0.7 && share < 0.9, `${Math.round(share * 100)}% before rounding`);
  assert.ok(shownShare > 0.75, `${Math.round(shownShare * 100)}% shown`);
});
