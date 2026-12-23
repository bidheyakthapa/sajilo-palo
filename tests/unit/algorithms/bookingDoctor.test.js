import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chooseBookingDoctor } from '@/lib/algorithms/bookingDoctor';

const doctor = (id, startsAt, endsAt, more) => ({
  id,
  startsAt,
  endsAt,
  isUsual: false,
  isAtWork: true,
  ...more,
});

test('the usual doctor takes the bookings when they are at work', () => {
  const doctors = [doctor(1, 10, 12, { isUsual: true }), doctor(2, 10, 17)];
  assert.equal(chooseBookingDoctor(doctors), 1);
});

test('when they are away, the longest day wins, then the lower id', () => {
  const usual = doctor(1, 10, 17, { isUsual: true, isAtWork: false });
  assert.equal(chooseBookingDoctor([usual, doctor(2, 10, 14), doctor(3, 10, 16)]), 3);
  assert.equal(chooseBookingDoctor([usual, doctor(3, 12, 16), doctor(2, 10, 14)]), 2);
});

test('nobody takes bookings when the admin chose nobody, or when nobody is at work', () => {
  assert.equal(chooseBookingDoctor([doctor(2, 10, 14)]), null);
  assert.equal(chooseBookingDoctor([doctor(1, 10, 14, { isUsual: true, isAtWork: false })]), null);
  assert.equal(chooseBookingDoctor([]), null);
});
