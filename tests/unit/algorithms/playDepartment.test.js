import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addMinutesLeft } from '../../../lib/algorithms/minutesLeft.js';
import { playDepartment } from '../../../lib/algorithms/playDepartment.js';
import { createRandom } from '../../../lib/algorithms/random.js';
import { at, makePatient, makeStation } from './helpers.js';
import { alwaysAsPredicted, makeDepartment, makePast } from './departmentHelpers.js';

const now = at('10:40');

/** Plays once with no random surprises, and gives the start times by stop id. */
function play(department, pastDetails) {
  const past = makePast({ visitRatios: alwaysAsPredicted, ...pastDetails });
  return playDepartment(addMinutesLeft(makeDepartment(department), past, now), past, now, createRandom(1));
}

const ram = makePatient({ id: 1, sortTime: at('10:10') });
const sita = makePatient({ id: 2, sortTime: at('10:20') });

test('each visit follows the one before, with a minute to walk in', () => {
  const currentPatient = { startedAt: at('10:35'), predictedMinutes: 10, mayNeedLab: false };
  const starts = play({ stations: [makeStation({ currentPatient, waiting: [ram, sita] })] });
  assert.equal(starts.get(1), at('10:46'));
  assert.equal(starts.get(2), at('10:57'));
});

test('a free doctor takes a walk-in from another line, but not a follow-up', () => {
  const followUp = makePatient({ id: 3, sortTime: at('10:05'), canMove: false });
  const busy = { startedAt: at('10:40'), predictedMinutes: 20, mayNeedLab: false };
  const starts = play({
    stations: [makeStation({ id: 1, currentPatient: busy, waiting: [followUp, sita] }), makeStation({ id: 2 })],
  });
  assert.equal(starts.get(2), at('10:41'));
  assert.equal(starts.get(3), at('11:01'));
});

test('someone still paying keeps their check-in place', () => {
  const arrival = { kind: 'walk_in', arrivedAt: at('10:38'), appointmentAt: null, isPriority: true };
  const busy = { startedAt: at('10:40'), predictedMinutes: 10, mayNeedLab: false };
  const starts = play({
    stations: [makeStation({ currentPatient: busy, waiting: [sita] })],
    paying: [{ arrival, stationId: null, predictedMinutes: 10 }],
  });
  assert.equal(starts.get(2), at('11:02'));
});

test('an appointment that comes and is due goes first', () => {
  const booked = { kind: 'follow_up', appointmentAt: at('10:45'), stationId: 1, predictedMinutes: 6, isPriority: false };
  const starts = play({ stations: [makeStation({ waiting: [ram, sita] })], appointments: [booked] });
  assert.equal(starts.get(1), at('10:41'));
  assert.equal(starts.get(2), at('10:59'));
});

test('an appointment is forgotten when nobody ever came this late', () => {
  const booked = { kind: 'follow_up', appointmentAt: at('10:00'), stationId: 1, predictedMinutes: 6, isPriority: false };
  const starts = play({ stations: [makeStation({ waiting: [sita] })], appointments: [booked] });
  assert.equal(starts.get(2), at('10:41'));
});

test('a patient at the lab comes back to the same doctor with a head start', () => {
  const atLab = [{ leftDoctorAt: at('10:15'), stationId: 1, predictedMinutes: 6, isPriority: false }];
  const late = makePatient({ id: 4, sortTime: at('10:39') });
  const starts = play({ stations: [makeStation({ waiting: [ram, late] })], atLab });
  assert.equal(starts.get(4), at('10:59'));
});

test('a break waits for the visit to end, and keeps its full length', () => {
  const currentPatient = { startedAt: at('10:35'), predictedMinutes: 10, mayNeedLab: false };
  const breaks = [{ startsAt: at('10:42'), endsAt: at('10:52') }];
  const starts = play({ stations: [makeStation({ currentPatient, breaks, waiting: [ram] })] });
  assert.equal(starts.get(1), at('10:56'));
});

test('a doctor who starts later calls nobody before that', () => {
  const starts = play({ stations: [makeStation({ startsAt: at('11:00'), waiting: [ram] })] });
  assert.equal(starts.get(1), at('11:01'));
});

test('people who do not come cost two minutes each, and their turn is the first call', () => {
  const starts = play({ stations: [makeStation({ waiting: [ram, sita] })] }, { missedCallShare: 1 });
  assert.equal(starts.get(1), at('10:41'));
  assert.equal(starts.get(2), at('10:43'));
});

test('a new priority patient goes before someone who came a little earlier', () => {
  const busy = { startedAt: at('10:40'), predictedMinutes: 60, mayNeedLab: false };
  const recent = makePatient({ id: 5, sortTime: at('10:39') });
  const walkIns = [{ startsAt: at('10:40'), endsAt: at('10:50'), perHour: 600 }];
  const department = { stations: [makeStation({ currentPatient: busy, waiting: [recent] })] };

  assert.equal(play(department, { walkIns, priorityShare: 0 }).get(5), at('11:41'));
  assert.ok(play(department, { walkIns, priorityShare: 1 }).get(5) > at('12:41'));
});

test('the wait for a called patient, the head start and the late limit come from the settings', () => {
  const rules = { headStartMinutes: 0, lateAfterMinutes: 10, placesBackAfterMiss: 2, minutesToCome: 5 };
  const missed = play({ stations: [makeStation({ waiting: [ram, sita] })], rules }, { missedCallShare: 1 });
  assert.equal(missed.get(2), at('10:46'));

  // Without a head start, the lab return stays behind someone who came before the report.
  const atLab = [{ leftDoctorAt: at('10:15'), stationId: 1, predictedMinutes: 6, isPriority: false }];
  const late = makePatient({ id: 4, sortTime: at('10:39') });
  const starts = play({ stations: [makeStation({ waiting: [ram, late] })], atLab, rules });
  assert.equal(starts.get(4), at('10:52'));
});

test('someone with no doctor yet is in the line of every doctor', () => {
  const nobodyYet = makePatient({ id: 6, sortTime: at('10:15') });
  const starts = play({
    stations: [makeStation({ waiting: [ram, sita] })],
    waitingWithoutStation: [nobodyYet],
  });
  assert.deepEqual([1, 6, 2].map((id) => starts.get(id)), [at('10:41'), at('10:52'), at('11:03')]);
});

test('a patient from another department gets a doctor after paying', () => {
  const arrival = { kind: 'transfer', arrivedAt: at('10:38'), appointmentAt: null, isPriority: false };
  const busy = { startedAt: at('10:40'), predictedMinutes: 10, mayNeedLab: false };
  const starts = play({
    stations: [makeStation({ currentPatient: busy, waiting: [sita] })],
    paying: [{ arrival, stationId: null, predictedMinutes: 10 }],
  });
  assert.equal(starts.get(2), at('11:02'));
});
