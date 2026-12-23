import assert from 'node:assert/strict';
import { test } from 'node:test';
import { joinPlayedLine } from '../../../lib/algorithms/joinPlayedLine.js';
import { addMinutesLeft } from '../../../lib/algorithms/minutesLeft.js';
import { playDepartment } from '../../../lib/algorithms/playDepartment.js';
import { createRandom } from '../../../lib/algorithms/random.js';
import { STARTING_RULES } from '../../../lib/algorithms/rules.js';
import { at, makePatient, makeStation } from './helpers.js';
import { alwaysAsPredicted, makeDepartment, makePast } from './departmentHelpers.js';

const noon = at('12:00');
const day = { startsAt: at('10:00'), endsAt: at('16:00') };
const seenNow = { startedAt: at('11:55'), predictedMinutes: 10, mayNeedLab: false };
const KARKI = 1;
const SHARMA = 2;

/** Lets one person join at noon, and says whose line they are in, or null. */
function findLine(kind, karki, { sharma = {}, appointmentAt = noon } = {}) {
  const doctors = [
    makeStation({ id: KARKI, ...day, isOnBookingDuty: true, ...karki }),
    makeStation({ id: SHARMA, ...day, ...sharma }),
  ];
  const hasTime = kind === 'booking' || kind === 'follow_up';
  const arrival = {
    kind, arrivedAt: noon, appointmentAt: hasTime ? appointmentAt : null, isPriority: false,
  };
  const person = { arrival, stationId: KARKI, predictedMinutes: 10, mayNeedLab: true, hasCheckedIn: true };
  const before = doctors.map(({ waiting }) => waiting.length);
  joinPlayedLine({ doctors, rules: STARTING_RULES }, person, noon);
  return doctors.find(({ waiting }, index) => waiting.length > before[index])?.id ?? null;
}

const GONE = {
  'has left': { isOpen: false, isOnBookingDuty: false },
  'is on leave': { isOnLeave: true, isOnBookingDuty: false },
  'is past their hours with nobody left': { endsAt: at('11:30') },
};

for (const [name, karki] of Object.entries(GONE)) {
  test(`when the doctor ${name}, a booking goes to another one`, () => {
    assert.equal(findLine('booking', karki), SHARMA);
  });

  test(`when the doctor ${name}, a follow-up and a lab return join no line`, () => {
    assert.equal(findLine('follow_up', karki), null);
    assert.equal(findLine('lab_return', karki), null);
  });
}

test('a doctor who is here gets their own patients', () => {
  for (const kind of ['booking', 'follow_up', 'lab_return']) assert.equal(findLine(kind, {}), KARKI);
});

test('past their hours, a doctor who still has patients sees their own too', () => {
  const late = { endsAt: at('11:30'), currentPatient: seenNow };
  assert.equal(findLine('follow_up', late), KARKI);
  assert.equal(findLine('lab_return', late), KARKI);
  assert.equal(findLine('booking', late, { appointmentAt: at('11:55') }), SHARMA);
});

test('the stand-in gets the booking, even with more work than the others', () => {
  const standIn = { isOnBookingDuty: true, waiting: [makePatient({ id: 9 }), makePatient({ id: 10 })] };
  assert.equal(findLine('booking', { isOnLeave: true, isOnBookingDuty: false }, { sharma: standIn }), SHARMA);
});

test('when every doctor has gone, nobody joins a line', () => {
  const gone = { isOpen: false };
  for (const kind of ['booking', 'walk_in', 'transfer']) {
    assert.equal(findLine(kind, gone, { sharma: gone }), null);
  }
});

function play(department) {
  const past = makePast({ visitRatios: alwaysAsPredicted, minutesAfterAppointment: [-5] });
  const input = addMinutesLeft(makeDepartment(department), past, noon);
  return playDepartment(input, past, noon, createRandom(1));
}

test('a booking whose doctor has left goes before the walk-ins of the other doctor', () => {
  const appointmentAt = at('12:15');
  const booked = { kind: 'booking', appointmentAt, stationId: KARKI, predictedMinutes: 10, isPriority: false };
  const waiting = [1, 2, 3].map((id) => makePatient({ id, sortTime: at('11:00') + id }));
  const starts = play({
    stations: [makeStation({ id: KARKI, ...day, isOpen: false }), makeStation({ id: SHARMA, ...day, waiting })],
    appointments: [booked],
  });
  assert.deepEqual([1, 2, 3].map((id) => starts.get(id)), [at('12:01'), at('12:12'), at('12:34')]);
});

test('a doctor past their hours sees their own line, but takes nobody else', () => {
  const late = { endsAt: at('11:30') };
  const own = makePatient({ id: 1 });
  const other = makePatient({ id: 2 });
  const starts = play({
    stations: [
      makeStation({ id: KARKI, ...day, ...late, waiting: [own] }),
      makeStation({ id: SHARMA, ...day, currentPatient: { ...seenNow, predictedMinutes: 60 }, waiting: [other] }),
    ],
  });
  assert.equal(starts.get(1), at('12:01'));
  assert.equal(starts.get(2), at('12:56'));
});

test('someone who waits with no doctor has no time once every doctor has gone', () => {
  const starts = play({
    stations: [makeStation({ id: KARKI, ...day, endsAt: at('11:30') })],
    waitingWithoutStation: [makePatient({ id: 1 })],
  });
  assert.equal(starts.size, 0);
});
