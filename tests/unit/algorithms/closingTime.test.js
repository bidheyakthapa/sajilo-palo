import assert from 'node:assert/strict';
import { test } from 'node:test';
import { shouldStopWalkIns } from '../../../lib/algorithms/closingTime.js';
import { at, makePatient, makeStation } from './helpers.js';

const now = at('15:00');
const closesAt = at('16:00');

function makeBusyStation(id, minutes) {
  return makeStation({ id, waiting: [makePatient({ predictedMinutes: minutes })] });
}

test('walk-ins continue while a visit can still finish', () => {
  assert.equal(shouldStopWalkIns([makeBusyStation(1, 40)], 10, now, closesAt), false);
});

test('a visit that ends exactly at closing time still fits', () => {
  assert.equal(shouldStopWalkIns([makeBusyStation(1, 50)], 10, now, closesAt), false);
});

test('walk-ins stop when the visit would end after closing', () => {
  assert.equal(shouldStopWalkIns([makeBusyStation(1, 51)], 10, now, closesAt), true);
});

test('walk-ins continue while at least one doctor has time', () => {
  const stations = [makeBusyStation(1, 90), makeBusyStation(2, 30)];
  assert.equal(shouldStopWalkIns(stations, 10, now, closesAt), false);
});

test('a break uses up time before closing', () => {
  const station = { ...makeBusyStation(1, 40), breaks: [{ startsAt: at('15:30'), endsAt: at('15:45') }] };
  assert.equal(shouldStopWalkIns([station], 10, now, closesAt), true);
});

test('walk-ins stop when no station is open', () => {
  assert.equal(shouldStopWalkIns([], 10, now, closesAt), true);
  assert.equal(shouldStopWalkIns([makeStation({ isOpen: false })], 10, now, closesAt), true);
});

test('walk-ins stop once the department has closed', () => {
  assert.equal(shouldStopWalkIns([makeStation()], 10, closesAt, closesAt), true);
});
