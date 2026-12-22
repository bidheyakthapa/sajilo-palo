import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeDoctor } from '@/lib/services/hospital/describeDoctor';
import { describeOpening } from '@/lib/services/hospital/describeOpening';
import { describeWeekdays } from '@/lib/time/weekdays';

const makeDoctor = (details) => ({
  id: 1,
  name: 'Dr. Sharma',
  isOpen: true,
  isOnLeave: false,
  weekdays: [0, 2, 4],
  startsAt: '10:00:00',
  endsAt: '14:00:00',
  nextDay: '2026-12-24',
  ...details,
});
const statusAt = (clock, details) => describeDoctor(makeDoctor(details), clock).status;

test('weekdays in a row become a range, but only from three days on', () => {
  assert.equal(describeWeekdays([0, 1, 2, 3, 4, 5]), 'Sunday to Friday');
  assert.equal(describeWeekdays([0, 2, 4]), 'Sunday, Tuesday, Thursday');
  assert.equal(describeWeekdays([2, 3]), 'Tuesday, Wednesday');
  assert.equal(describeWeekdays([5]), 'Friday');
});

test('a doctor is here only during their hours', () => {
  assert.equal(statusAt('09:59:59'), 'From 10:00');
  assert.equal(statusAt('10:00:00'), 'Here');
  assert.equal(statusAt('14:00:00'), 'Gone home');
  assert.equal(statusAt('11:00:00', { startsAt: null, endsAt: null }), 'Not today');
  assert.equal(statusAt('11:00:00', { isOpen: false }), 'Away');
});

test('a doctor on leave shows when they are back, and never why they are away', () => {
  const doctor = makeDoctor({ isOnLeave: true, nextDay: '2026-12-28' });
  assert.deepEqual(describeDoctor(doctor, '11:00:00'), {
    id: 1,
    name: 'Dr. Sharma',
    detail: 'Back on 28 December',
    status: 'Away',
    isHere: false,
  });
  const long = makeDoctor({ isOnLeave: true, nextDay: null });
  assert.equal(describeDoctor(long, '11:00:00').detail, 'Sunday, Tuesday, Thursday');
});

test('the title follows the day', () => {
  const clinics = [{ closesAt: '16:00:00' }, { closesAt: '17:00:00' }];
  const titleAt = (clock, details) =>
    describeOpening({ clinics, doctors: [makeDoctor(details)], clock }).title;
  assert.equal(titleAt('08:00:00'), 'Opens at 10:00');
  assert.equal(titleAt('11:00:00'), 'Open until 5:00');
  assert.equal(titleAt('17:00:00'), 'Closed now');
  assert.equal(titleAt('11:00:00', { startsAt: null }), 'Closed today');
  assert.equal(titleAt('11:00:00', { isOnLeave: true }), 'Closed today');
  assert.equal(titleAt('11:00:00', { isOpen: false }), 'Closed now');
});

test('the days when no doctor works are the closed days', () => {
  const closedOn = (weekdays) =>
    describeOpening({ clinics: [], doctors: [makeDoctor({ weekdays })], clock: '11:00:00' }).closedOn;
  assert.equal(closedOn([0, 1, 2, 3, 4, 5]), 'Closed on Saturday');
  assert.equal(closedOn([0, 1, 2, 3, 4]), 'Closed on Friday and Saturday');
  assert.equal(closedOn([0, 1, 2, 3, 4, 5, 6]), 'Open every day');
});
