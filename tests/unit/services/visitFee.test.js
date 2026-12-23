import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeFee, feeOn } from '@/lib/services/booking/visitFee';

/** A fee that a doctor's visit has used, so it covers follow-ups. */
const makeFee = (details) => ({
  id: 1,
  ticketId: 10,
  coversUntil: '2026-12-29',
  seenOn: '2026-12-22',
  isKept: false,
  ...details,
});

const makeVisit = (details) => ({
  kind: 'follow_up',
  ticketFee: 500,
  fees: [makeFee()],
  isAfterReport: false,
  isDoctorAway: false,
  staysFree: false,
  startsAt: new Date('2026-12-28T11:00:00+05:45'),
  ...details,
});

test('a follow-up is free up to and on the last covered day', () => {
  assert.equal(feeOn('2026-12-29', makeVisit()), 0);
  assert.equal(feeOn('2026-12-30', makeVisit()), 500);
  assert.equal(feeOn('2026-12-24', makeVisit({ fees: [] })), 500);
});

test('coming back for a slow report is free on any day', () => {
  const visit = makeVisit({ isAfterReport: true, fees: [] });
  assert.equal(feeOn('2027-01-20', visit), 0);
  assert.equal(describeFee('2027-01-20', visit, 7), 'Free, for your report');
});

test('a free follow-up stays free on a later day when the doctor is away', () => {
  assert.equal(feeOn('2027-01-10', makeVisit({ isDoctorAway: true })), 0);
  const paid = makeVisit({ isDoctorAway: true, fees: [makeFee({ coversUntil: '2026-12-27' })] });
  assert.equal(feeOn('2027-01-10', paid), 500);
  assert.equal(feeOn('2027-01-10', makeVisit({ isDoctorAway: true, kind: 'booking' })), 500);
});

test('a visit with the promise to stay free costs nothing on any day', () => {
  const visit = makeVisit({ staysFree: true, fees: [makeFee({ coversUntil: '2026-12-01' })] });
  assert.equal(feeOn('2027-02-02', visit), 0);
});

test('a booking always costs the ticket, even while an earlier fee still counts', () => {
  const booking = makeVisit({ kind: 'booking' });
  assert.equal(describeFee('2026-12-24', booking, 7), 'Rs 500, pay when you come');
});

test('the fee is said in words', () => {
  assert.equal(describeFee('2026-12-24', makeVisit(), 7), 'Free with your last ticket');
  assert.equal(describeFee('2026-12-31', makeVisit(), 7), 'Rs 500, after your 7 free days');
  assert.equal(describeFee('2026-12-31', makeVisit({ ticketFee: 0 }), 7), 'Free');
});
