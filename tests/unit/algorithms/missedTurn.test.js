import assert from 'node:assert/strict';
import { test } from 'node:test';
import { moveBackAfterMiss } from '../../../lib/algorithms/missedTurn.js';
import { pickNextPatient } from '../../../lib/algorithms/pickNext.js';
import { at, makePatient } from './helpers.js';

const now = at('11:05');
const missed = makePatient({ id: 1, sortTime: at('10:00') });
const walkIns = ['10:10', '10:20', '10:30'].map((clock, index) =>
  makePatient({ id: index + 2, sortTime: at(clock) }),
);

function makeDue(id, clock) {
  return makePatient({ id, sortTime: at(clock), dueAt: at(clock) });
}

/** The ids in the order they would be called after the miss. */
function callingOrder(patient, others) {
  let line = [moveBackAfterMiss(patient, others, now), ...others];
  const ids = [];
  while (line.length > 0) {
    const next = pickNextPatient(line, now);
    ids.push(next.id);
    line = line.filter((person) => person !== next);
  }
  return ids;
}

test('goes just behind the second person', () => {
  assert.deepEqual(callingOrder(missed, walkIns), [2, 3, 1, 4]);
});

test('with 2 people waiting, goes to the end', () => {
  assert.deepEqual(callingOrder(missed, walkIns.slice(0, 2)), [2, 3, 1]);
});

test('with 1 person waiting, goes to the end', () => {
  assert.deepEqual(callingOrder(missed, walkIns.slice(0, 1)), [2, 1]);
});

test('with nobody waiting, nothing changes', () => {
  assert.deepEqual(moveBackAfterMiss(missed, [], now), missed);
});

test('the order of the array does not matter', () => {
  assert.deepEqual(callingOrder(missed, walkIns.toReversed()), [2, 3, 1, 4]);
});

test('an appointment behind two walk-ins is no longer due', () => {
  const appointment = makeDue(1, '11:00');
  assert.equal(moveBackAfterMiss(appointment, walkIns, now).dueAt, null);
  assert.deepEqual(callingOrder(appointment, walkIns), [2, 3, 1, 4]);
});

test('behind two due appointments, is called right after them and before the walk-ins', () => {
  const b = makeDue(5, '10:40');
  const e = makeDue(6, '11:00');
  const others = [b, e, ...['10:20', '10:30', '10:35'].map((clock, index) =>
    makePatient({ id: index + 2, sortTime: at(clock) }),
  )];

  assert.equal(moveBackAfterMiss(missed, others, now).dueAt, at('11:00'));
  assert.deepEqual(callingOrder(missed, others), [5, 6, 1, 2, 3, 4]);
});

test('with one due appointment, goes behind it and one walk-in', () => {
  assert.deepEqual(callingOrder(missed, [...walkIns, makeDue(5, '11:00')]), [5, 2, 1, 3, 4]);
});

test('with three due appointments, goes between the second and the third', () => {
  const others = [makeDue(5, '10:45'), makeDue(6, '11:00'), makeDue(7, '11:05')];
  assert.deepEqual(callingOrder(missed, others), [5, 6, 1, 7]);
});

test('the admin can change how many people go first', () => {
  const rules = { headStartMinutes: 20, lateAfterMinutes: 10, placesBackAfterMiss: 1 };
  assert.equal(moveBackAfterMiss(missed, walkIns, now, rules).sortTime, at('10:10') + 1);
});
