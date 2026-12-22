import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pickNextPatient, pickPatientToTake } from '../../../lib/algorithms/pickNext.js';
import { at, makeArrival, makePatient } from './helpers.js';

const appointmentAt11 = { kind: 'booking', arrivedAt: at('10:40'), appointmentAt: at('11:00') };

test('an empty line gives nobody', () => {
  assert.equal(pickNextPatient([], at('10:00')), null);
  assert.equal(pickPatientToTake([], at('10:00')), null);
});

test('a senior from 10:15 goes before 10:00 but after 9:50', () => {
  const from950 = makeArrival(1, { arrivedAt: at('09:50') });
  const from1000 = makeArrival(2, { arrivedAt: at('10:00') });
  const senior = makeArrival(3, { arrivedAt: at('10:15'), isPriority: true });

  assert.equal(pickNextPatient([from950, from1000, senior], at('10:20')), from950);
  assert.equal(pickNextPatient([from1000, senior], at('10:20')), senior);
});

test('an 11:00 appointment goes first at 11:00, but not at 10:55', () => {
  const walkIn = makeArrival(1, { arrivedAt: at('10:20') });
  const appointment = makeArrival(2, appointmentAt11);

  assert.equal(pickNextPatient([walkIn, appointment], at('10:55')), walkIn);
  assert.equal(pickNextPatient([walkIn, appointment], at('11:00')), appointment);
});

test('when two appointments are due, the earlier one goes first', () => {
  const later = makeArrival(1, { ...appointmentAt11, appointmentAt: at('11:15') });
  const earlier = makeArrival(2, appointmentAt11);
  assert.equal(pickNextPatient([later, earlier], at('11:20')), earlier);
});

test('when sort times are equal, the person who joined first goes first', () => {
  const first = makePatient({ id: 1 });
  const second = makePatient({ id: 2 });
  assert.equal(pickNextPatient([first, second], at('10:30')), first);
});

test('a free doctor takes the walk-in with the earliest sort time', () => {
  const walkIn = makeArrival(1, { arrivedAt: at('10:05') });
  const senior = makeArrival(2, { arrivedAt: at('10:15'), isPriority: true });
  assert.equal(pickPatientToTake([walkIn, senior], at('10:30')), senior);
});

test('a free doctor never takes a follow-up, a lab return or an appointment', () => {
  const followUp = makeArrival(1, { ...appointmentAt11, kind: 'follow_up' });
  const labReturn = makeArrival(2, { kind: 'lab_return', arrivedAt: at('10:30') });
  const booking = makeArrival(3, appointmentAt11);
  const walkIn = makeArrival(4, { arrivedAt: at('11:05') });

  assert.equal(pickPatientToTake([followUp, labReturn, booking, walkIn], at('11:10')), walkIn);
  assert.equal(pickPatientToTake([followUp, labReturn, booking], at('11:10')), null);
});
