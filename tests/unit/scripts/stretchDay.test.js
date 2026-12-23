import assert from 'node:assert/strict';
import { test } from 'node:test';
import { stretchDay } from '@/db/scenarios/stretchDay';
import { WORKING_TIMES } from '@/lib/validation/admin/doctor';

const stretch = (startsAt, endsAt, clock) => Object.values(stretchDay({ startsAt, endsAt }, clock));

test('usual hours stay when the doctor has begun and has two hours left', () => {
  assert.deepEqual(stretch('10:00', '14:00', '10:00'), ['10:00', '14:00']);
  assert.deepEqual(stretch('10:00', '14:00', '12:00'), ['10:00', '14:00']);
});

test('the day becomes longer only as far as needed', () => {
  assert.deepEqual(stretch('10:00', '14:00', '09:00'), ['08:00', '14:00']);
  assert.deepEqual(stretch('10:00', '14:00', '07:20'), ['07:00', '14:00']);
  assert.deepEqual(stretch('10:00', '14:00', '13:00'), ['10:00', '15:00']);
  assert.deepEqual(stretch('10:00', '16:00', '14:10'), ['10:00', '16:30']);
  assert.deepEqual(stretch('10:00', '17:00', '16:30'), ['10:00', '18:30']);
  assert.deepEqual(stretch('10:00', '17:00', '17:30'), ['10:00', '18:30']);
});

test('at night it goes past the times that the admin can choose', () => {
  assert.deepEqual(stretch('10:00', '14:00', '06:59'), ['00:00', '14:00']);
  assert.deepEqual(stretch('10:00', '14:00', '17:31'), ['10:00', '23:59']);
  assert.deepEqual(stretch('10:00', '14:00', '23:30'), ['10:00', '23:59']);
});

test('from 7:00 to 17:30, every minute gives hours that the admin can save', () => {
  for (let minute = 7 * 60; minute <= 17 * 60 + 30; minute += 1) {
    const clock = [Math.floor(minute / 60), minute % 60].map((n) => String(n).padStart(2, '0')).join(':');
    const [startsAt, endsAt] = stretch('10:00', '14:00', clock);
    assert.ok(WORKING_TIMES.includes(startsAt) && WORKING_TIMES.includes(endsAt), clock);
    assert.ok(startsAt <= clock && clock < endsAt, clock);
  }
});
