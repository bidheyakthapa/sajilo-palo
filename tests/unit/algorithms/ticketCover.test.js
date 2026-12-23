import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findCoveringFee } from '../../../lib/algorithms/ticketCover.js';

const makeFee = (details) => ({
  id: 1,
  ticketId: 10,
  coversUntil: '2026-12-29',
  seenOn: null,
  isKept: false,
  ...details,
});

/** The id of the fee that pays, or null. */
const find = (fees, date, more) =>
  findCoveringFee(fees, { date, isFollowUp: false, ...more })?.id ?? null;

test('an unused fee pays for a first visit until its last free day', () => {
  assert.equal(find([makeFee()], '2026-12-29'), 1);
  assert.equal(find([makeFee()], '2026-12-30'), null);
});

test('after the visit it pays for follow-ups only, except on the day of the visit', () => {
  const used = makeFee({ seenOn: '2026-12-23' });
  assert.equal(find([used], '2026-12-23'), 1);
  assert.equal(find([used], '2026-12-24'), null);
  assert.equal(find([used], '2026-12-24', { isFollowUp: true }), 1);
});

test('a fee that waits for another visit pays for nothing else', () => {
  const kept = makeFee({ isKept: true });
  assert.equal(find([kept], '2026-12-24'), null);
  assert.equal(find([kept], '2026-12-24', { isFollowUp: true }), null);
});

test('a used fee pays before an unused one, but the fee of the own ticket comes first', () => {
  const fees = [makeFee({ id: 1 }), makeFee({ id: 2, ticketId: 20, seenOn: '2026-12-22' })];
  assert.equal(find(fees, '2026-12-24', { isFollowUp: true }), 2);
  assert.equal(find(fees, '2026-12-24', { isFollowUp: true, ticketId: 10 }), 1);
  assert.equal(find(fees, '2026-12-24'), 1);
});
