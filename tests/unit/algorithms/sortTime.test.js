import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  addLateHeadStart,
  calculateDeskSortTime,
  calculateDueAt,
  calculateSortTime,
  canMoveToAnotherDoctor,
  hasHeadStart,
  startAgain,
  isTooLate,
  takeBackHeadStart,
} from '../../../lib/algorithms/sortTime.js';
import { at } from './helpers.js';

function arrive(details) {
  return { kind: 'walk_in', arrivedAt: at('10:15'), appointmentAt: null, isPriority: false, ...details };
}

test('a walk-in is sorted by check-in time and is never due', () => {
  assert.equal(calculateSortTime(arrive()), at('10:15'));
  assert.equal(calculateDueAt(arrive()), null);
});

for (const kind of ['booking', 'follow_up']) {
  test(`a ${kind} that is early uses the appointment time`, () => {
    const early = arrive({ kind, arrivedAt: at('10:30'), appointmentAt: at('11:00') });
    assert.equal(calculateSortTime(early), at('11:00'));
    assert.equal(calculateDueAt(early), at('11:00'));
  });

  test(`a ${kind} exactly 10 minutes late keeps the appointment`, () => {
    const late = arrive({ kind, arrivedAt: at('11:10'), appointmentAt: at('11:00') });
    assert.equal(calculateSortTime(late), at('11:00'));
    assert.equal(calculateDueAt(late), at('11:00'));
  });

  test(`a ${kind} 11 minutes late is sorted by check-in and is never due`, () => {
    const late = arrive({ kind, arrivedAt: at('11:11'), appointmentAt: at('11:00') });
    assert.equal(calculateSortTime(late), at('11:11'));
    assert.equal(calculateDueAt(late), null);
  });
}

test('a lab return and a transfer each get 20 minutes', () => {
  assert.equal(calculateSortTime(arrive({ kind: 'lab_return' })), at('09:55'));
  assert.equal(calculateSortTime(arrive({ kind: 'transfer' })), at('09:55'));
});

test('a senior walk-in gets 20 minutes', () => {
  assert.equal(calculateSortTime(arrive({ isPriority: true })), at('09:55'));
});

test('a senior back from the lab gets 20 minutes, not 40', () => {
  const senior = arrive({ kind: 'lab_return', isPriority: true });
  assert.equal(calculateSortTime(senior), at('09:55'));
  assert.equal(hasHeadStart(senior), true);
});

test('priority moves an appointment up the line, but not the time it is due', () => {
  const senior = arrive({ kind: 'booking', appointmentAt: at('11:00'), isPriority: true });
  assert.equal(calculateSortTime(senior), at('10:40'));
  assert.equal(calculateDueAt(senior), at('11:00'));
});

test('at a desk, only priority changes the time a patient joined', () => {
  assert.equal(calculateDeskSortTime(at('10:15'), false), at('10:15'));
  assert.equal(calculateDeskSortTime(at('10:15'), true), at('09:55'));
});

test('a card checked later moves a patient up from their current place', () => {
  const sortTimeAfterMiss = at('10:20');
  assert.equal(addLateHeadStart(sortTimeAfterMiss, false), at('10:00'));
});

test('a card checked later gives a lab return nothing extra', () => {
  const labReturn = arrive({ kind: 'lab_return' });
  const sortTime = calculateSortTime(labReturn);
  assert.equal(addLateHeadStart(sortTime, hasHeadStart(labReturn)), sortTime);
});

test('only walk-ins and late bookings can move to another doctor', () => {
  const late = { arrivedAt: at('11:30'), appointmentAt: at('11:00') };
  const onTime = { arrivedAt: at('10:50'), appointmentAt: at('11:00') };

  assert.equal(canMoveToAnotherDoctor(arrive()), true);
  assert.equal(canMoveToAnotherDoctor(arrive({ kind: 'booking', ...late })), true);
  assert.equal(canMoveToAnotherDoctor(arrive({ kind: 'booking', ...onTime })), false);
  assert.equal(canMoveToAnotherDoctor(arrive({ kind: 'follow_up', ...late })), false);
  assert.equal(canMoveToAnotherDoctor(arrive({ kind: 'lab_return' })), false);
  assert.equal(canMoveToAnotherDoctor(arrive({ kind: 'transfer' })), false);
});

test('a card marked by mistake gives the 20 minutes back', () => {
  assert.equal(takeBackHeadStart(addLateHeadStart(at('10:15'), false)), at('10:15'));
});

test('someone who comes back after missing their turn is sorted by that moment', () => {
  const back = arrive({ kind: 'follow_up', appointmentAt: null });
  assert.equal(calculateSortTime(back), at('10:15'));
  assert.equal(calculateDueAt(back), null);
  assert.equal(canMoveToAnotherDoctor(back), false);
});

test('the numbers that the admin saved are used', () => {
  const rules = { headStartMinutes: 30, lateAfterMinutes: 0, placesBackAfterMiss: 2 };
  const late = arrive({ kind: 'booking', appointmentAt: at('10:14') });
  assert.equal(calculateSortTime(arrive({ isPriority: true }), rules), at('09:45'));
  assert.equal(calculateDeskSortTime(at('10:15'), true, rules), at('09:45'));
  assert.equal(calculateDueAt(late), at('10:14'));
  assert.equal(calculateDueAt(late, rules), null);
  assert.equal(canMoveToAnotherDoctor(late, rules), true);
});

test('a clock that shows 10:55 is on time for 10:45, and 10:56 is late', () => {
  assert.equal(isTooLate(at('10:45'), at('10:55') + 59_999), false);
  assert.equal(isTooLate(at('10:45'), at('10:56')), true);
});

test('after "Put back", every patient counts from that moment and has no appointment', () => {
  const kindAfter = {
    walk_in: 'walk_in',
    booking: 'booking',
    follow_up: 'follow_up',
    lab_return: 'follow_up',
    transfer: 'walk_in',
  };
  for (const [kind, expected] of Object.entries(kindAfter)) {
    const patient = startAgain(arrive({ kind, appointmentAt: at('11:00') }), at('10:50'));
    assert.equal(patient.kind, expected);
    assert.equal(calculateSortTime(patient), at('10:50'));
    assert.equal(calculateDueAt(patient), null);
  }
});

test('after "Put back", a card still gives its head start', () => {
  const senior = startAgain(arrive({ kind: 'lab_return', isPriority: true }), at('10:50'));
  assert.equal(calculateSortTime(senior), at('10:30'));
});
