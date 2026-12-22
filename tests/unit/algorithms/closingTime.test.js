import assert from 'node:assert/strict';
import { test } from 'node:test';
import { shouldStopWalkIns } from '../../../lib/algorithms/closingTime.js';
import { chooseStation } from '../../../lib/algorithms/leastWork.js';
import { at, makePatient, makeStation } from './helpers.js';

const now = at('13:55');

function makeDoctor(id, minutesOfWork, endsAt) {
  const waiting = minutesOfWork > 0 ? [makePatient({ predictedMinutes: minutesOfWork })] : [];
  return makeStation({ id, waiting, endsAt: at(endsAt) });
}

test('walk-ins continue when one doctor ends soon but another has time', () => {
  const doctorA = makeDoctor(1, 0, '14:00');
  const doctorB = makeDoctor(2, 20, '17:00');
  const walkIn = makePatient({ sortTime: now });

  assert.equal(shouldStopWalkIns([doctorA, doctorB], 10, now), false);
  assert.equal(chooseStation(walkIn, [doctorA, doctorB], now), doctorB);
});

test('walk-ins stop when no doctor could finish in time', () => {
  const doctors = [makeDoctor(1, 0, '14:00'), makeDoctor(2, 20, '14:00')];
  assert.equal(shouldStopWalkIns(doctors, 10, now), true);
});

test('a visit that ends exactly at the end of the day still fits', () => {
  assert.equal(shouldStopWalkIns([makeDoctor(1, 55, '15:00')], 10, now), false);
  assert.equal(shouldStopWalkIns([makeDoctor(1, 56, '15:00')], 10, now), true);
});

test('a break uses up time before the end of the day', () => {
  const doctor = makeDoctor(1, 45, '15:00');
  const tea = { startsAt: at('14:30'), endsAt: at('14:45') };

  assert.equal(shouldStopWalkIns([doctor], 10, now), false);
  assert.equal(shouldStopWalkIns([{ ...doctor, breaks: [tea] }], 10, now), true);
});

test('walk-ins stop when nobody is working', () => {
  assert.equal(shouldStopWalkIns([], 10, now), true);
  assert.equal(shouldStopWalkIns([makeStation({ isOpen: false })], 10, now), true);
});
