import assert from 'node:assert/strict';
import { test } from 'node:test';
import { estimateStartTimes, findRange, roundRange } from '../../../lib/algorithms/monteCarlo.js';
import { createRandom } from '../../../lib/algorithms/random.js';
import { MINUTE } from '../../../lib/algorithms/rules.js';
import { at, makePatient, makeStation } from './helpers.js';
import { makeDepartment, makePast } from './departmentHelpers.js';

const now = at('10:40');
const estimate = (department, past = makePast(), seed = 1) =>
  estimateStartTimes(department, past, now, createRandom(seed));

test('the same seed gives the same ranges', () => {
  const department = makeDepartment({
    stations: [makeStation({ waiting: [makePatient({ id: 1 }), makePatient({ id: 2 })] })],
  });
  assert.deepEqual(estimate(department), estimate(department));
});

test('an empty line gives no ranges', () => {
  assert.deepEqual(estimate(makeDepartment({ stations: [makeStation()] })), []);
  assert.deepEqual(estimate(makeDepartment({ stations: [] })), []);
});

test('when everyone is on a break, nobody starts before it ends', () => {
  const lunch = [{ startsAt: at('10:30'), endsAt: at('11:10') }];
  const [range] = estimate(makeDepartment({
    stations: [
      makeStation({ id: 1, breaks: lunch, waiting: [makePatient({ id: 7 })] }),
      makeStation({ id: 2, breaks: lunch }),
    ],
  }));
  assert.equal(range.id, 7);
  assert.ok(range.from >= at('11:10') && range.to <= at('11:15'));
});

test('a person further back has a later and wider range', () => {
  const waiting = [1, 2, 3, 4, 5, 6].map((id) => makePatient({ id, sortTime: at('10:00') + id }));
  const ranges = estimate(makeDepartment({ stations: [makeStation({ waiting })] }));
  const second = ranges.find(({ id }) => id === 2);
  const sixth = ranges.find(({ id }) => id === 6);

  assert.ok(sixth.from > second.to);
  assert.ok(sixth.to - sixth.from > second.to - second.from);
});

test('someone nobody can call has no range', () => {
  const followUp = makePatient({ id: 1, canMove: false });
  const walkIn = makePatient({ id: 2, canMove: true });
  const ranges = estimate(makeDepartment({
    stations: [makeStation({ id: 1, isOpen: false, waiting: [followUp, walkIn] }), makeStation({ id: 2 })],
  }));
  assert.deepEqual(ranges.map(({ id }) => id), [2]);
});

test('the range leaves out the earliest and the latest tenth', () => {
  const times = Array.from({ length: 1000 }, (_, index) => 1000 - index);
  assert.deepEqual(findRange(times), { from: 100, to: 900 });
});

test('rounding goes to 5-minute marks, and widens a range that lost too much', () => {
  // Half start at 10:47 and half at 10:52. The nearest marks, 10:45 and 10:50, hold only half.
  const times = Array.from({ length: 100 }, (_, index) => at(index < 50 ? '10:47' : '10:52'));
  assert.deepEqual(roundRange(findRange(times), times), { from: at('10:45'), to: at('10:55') });
});

test('empty past facts are refused, and the error names the list', () => {
  const department = makeDepartment({ stations: [makeStation()] });
  for (const name of ['paymentMinutes', 'labMinutes', 'walkingMinutes', 'minutesAfterAppointment']) {
    assert.throws(() => estimate(department, makePast({ [name]: [] })), new RegExp(name));
  }
  assert.doesNotThrow(() => estimate(department, makePast({ visitRatios: [], walkIns: [] })));
});

test('a busy department does not take much work', () => {
  const makeWaiting = (first) =>
    Array.from({ length: 12 }, (_, index) => makePatient({ id: first + index, sortTime: at('10:00') + index }));
  const currentPatient = { startedAt: at('10:35'), predictedMinutes: 10, mayNeedLab: true };
  const department = makeDepartment({
    stations: [1, 2, 3].map((id) => makeStation({ id, currentPatient, waiting: makeWaiting(id * 100) })),
  });
  const walkIns = [{ startsAt: at('10:00'), endsAt: at('14:00'), perHour: 12 }];

  const before = process.cpuUsage();
  const ranges = estimate(department, makePast({ walkIns, priorityShare: 0.1, labShare: 0.25 }));
  const { user, system } = process.cpuUsage(before);
  const workSeconds = (user + system) / 1_000_000;

  assert.equal(ranges.length, 36);
  // This is the work of the processor, not the time on the clock. On a busy computer the clock
  // also counts the work of other programs. It is usually far below 1 second.
  assert.ok(workSeconds < 3, `took ${workSeconds.toFixed(1)} seconds of work`);
  assert.ok(ranges.every(({ from, to }) => to - from >= 5 * MINUTE));
});
