import assert from 'node:assert/strict';
import { test } from 'node:test';
import { countChangedVisits, isAtWork } from '@/lib/algorithms/bookedVisits';

// 29 December 2026 is a Tuesday, which is weekday 2.
const TUESDAY = '2026-12-29';
const works = (id, startsAt = '10:00', endsAt = '14:00') => ({
  id,
  days: [{ weekday: 2, startsAt, endsAt }],
  breaks: [],
  leaves: [],
});
const onLeave = (doctor) => ({ ...doctor, leaves: [{ fromDate: TUESDAY, toDate: TUESDAY }] });
const visit = (kind, clock = '11:00') => ({ doctorId: 1, kind, date: TUESDAY, clock });
const NONE = { lost: 0, otherDoctor: 0, inBreak: 0 };

test('a doctor is at work from the first minute until just before the last', () => {
  const at = (clock) => isAtWork(works(1), { date: TUESDAY, clock });
  assert.deepEqual(['09:59', '10:00', '13:59', '14:00'].map(at), [false, true, true, false]);
  assert.equal(isAtWork(works(1), { date: '2026-12-30', clock: '11:00' }), false);
  assert.equal(isAtWork(onLeave(works(1)), { date: TUESDAY, clock: '11:00' }), false);
});

test('a doctor who has gone home is not at work for the rest of that day only', () => {
  const doctor = { ...works(1), wentHomeOn: TUESDAY };
  assert.equal(isAtWork(doctor, { date: TUESDAY, clock: '11:00' }), false);
  assert.equal(isAtWork(doctor, { date: '2027-01-05', clock: '11:00' }), true);
});

test('a follow-up needs its own doctor, and a booking takes anyone at work', () => {
  const [before, after] = [[works(1), works(2)], [onLeave(works(1)), works(2)]];
  assert.deepEqual(countChangedVisits([visit('follow_up')], before, after), { ...NONE, lost: 1 });
  const booking = countChangedVisits([visit('booking')], before, after);
  assert.deepEqual(booking, { ...NONE, otherDoctor: 1 });
});

test('a booking is lost when the other doctor is not there at that time', () => {
  const later = works(2, '12:00', '16:00');
  const count = countChangedVisits([visit('booking')], [works(1), later], [onLeave(works(1)), later]);
  assert.deepEqual(count, { ...NONE, lost: 1 });
});

test('the doctor who helps out can also be the one who goes away', () => {
  const away = onLeave(works(1));
  const count = countChangedVisits([visit('booking')], [away, works(2)], [away, onLeave(works(2))]);
  assert.deepEqual(count, { ...NONE, lost: 1 });
});

test('a visit that was lost before is not counted again', () => {
  const away = [onLeave(works(1))];
  assert.deepEqual(countChangedVisits([visit('follow_up')], away, away), NONE);
});

test('a new break counts, but a break that was there does not', () => {
  const withBreak = { ...works(1), breaks: [{ startsAt: '10:45', minutes: 30 }] };
  const count = countChangedVisits([visit('follow_up')], [works(1)], [withBreak]);
  assert.deepEqual(count, { ...NONE, inBreak: 1 });
  assert.deepEqual(countChangedVisits([visit('follow_up')], [withBreak], [withBreak]), NONE);
  const edge = countChangedVisits([visit('follow_up', '11:15')], [works(1)], [withBreak]);
  assert.deepEqual(edge, NONE);
});
