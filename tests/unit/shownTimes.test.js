import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findOpenTimes, timesOfChosenDoctor } from '@/lib/shownTimes';

const at = (day, clock) => new Date(`2026-12-${day}T${clock}:00+05:45`).toISOString();

/** A day of the list, with the times of the given clocks. */
function makeDay(day, ...clocks) {
  return { date: `2026-12-${day}`, times: clocks.map((clock) => at(day, clock)), clashes: {} };
}

/** What is open, as a date and a part. */
function findOpen(days, choice) {
  const { day, part } = findOpenTimes(days, choice);
  return [day.date, part.name];
}

test('while the times of another doctor are here, there is nothing to choose', () => {
  const sharma = { doctorId: 2, days: [] };
  const thapa = { doctorId: 3, days: [] };
  assert.equal(timesOfChosenDoctor(sharma, null), sharma);

  // Dr. Thapa is tapped, and the answer is still on the way.
  assert.equal(timesOfChosenDoctor(sharma, 3), null);
  assert.equal(timesOfChosenDoctor(thapa, 3), thapa);

  // Dr. Karki is tapped, and the answer for Dr. Thapa comes late.
  assert.equal(timesOfChosenDoctor(thapa, 1), null);
});

test('the chosen time stays in sight when an earlier part comes back', () => {
  const choice = { time: at(24, '13:30'), date: '2026-12-24', wantedPart: null };
  assert.deepEqual(findOpen([makeDay(24, '13:30', '13:45')], choice), ['2026-12-24', 'Afternoon']);
  const refreshed = [makeDay(24, '10:00', '13:30', '13:45')];
  assert.deepEqual(findOpen(refreshed, choice), ['2026-12-24', 'Afternoon']);
});

test('the chosen time stays in sight when an earlier day comes back', () => {
  // The open day is another one, so only the time itself can lead to the right day.
  const choice = { time: at(24, '10:00'), date: '2026-12-23', wantedPart: null };
  const refreshed = [makeDay(23, '11:45'), makeDay(24, '10:00')];
  assert.deepEqual(findOpen(refreshed, choice), ['2026-12-24', 'Morning']);
});

test('without a time, the wanted part is open, or the first one with a time to take', () => {
  const day = makeDay(24, '10:00', '13:30');
  const choice = { time: undefined, date: '2026-12-24', wantedPart: null };
  assert.deepEqual(findOpen([day], choice), ['2026-12-24', 'Morning']);
  assert.deepEqual(findOpen([day], { ...choice, wantedPart: 'Afternoon' })[1], 'Afternoon');

  const clashes = { [at(24, '10:00')]: 'Hari already has a time in Dental.' };
  assert.deepEqual(findOpen([{ ...day, clashes }], choice)[1], 'Afternoon');
});

test('when the open day is gone, the first day takes its place', () => {
  const choice = { time: undefined, date: '2026-12-24', wantedPart: null };
  assert.deepEqual(findOpen([makeDay(25, '10:00')], choice), ['2026-12-25', 'Morning']);
});
