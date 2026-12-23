import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { POST as cancelVisit } from '@/app/api/appointments/[id]/cancel/route';
import { callRoute } from '@/tests/integration/callRoute';
import { beSeen, come, startOver, takeOtherDay, waitForNobody } from '@/tests/integration/feeStory';
import { query } from '@/tests/integration/hospital';
import { patientCookie } from '@/tests/integration/signIn';
import { setUpTestDatabase } from '@/tests/integration/testDatabase';

// Hari has paid and waits in the line, and then the last doctor goes home. See feeStory.js.
setUpTestDatabase('unused_fee_waits');
beforeEach(startOver);

const HARI = '9800000002';

test('after choosing another day, the fee waits for that visit, and a walk-in meanwhile costs', async () => {
  const { ticketId } = await waitForNobody();
  await takeOtherDay(ticketId);
  const [visit] = await query(`SELECT id, stays_free FROM appointments WHERE status = 'booked'`);
  assert.equal(visit.stays_free, true);
  const [fee] = await query('SELECT kept_for_id FROM payments WHERE ticket_id = $1', [ticketId]);
  assert.equal(fee.kept_for_id, visit.id);

  // Later than the next day, so that a number on the next day is a new visit.
  await query(`UPDATE appointments SET starts_at = starts_at + interval '3 days'`);
  const walkIn = await come(1);
  assert.equal(walkIn.mustPay, true);
  await query(`UPDATE stops SET status = 'cancelled' WHERE ticket_id = $1`, [walkIn.ticketId]);
  await query(`UPDATE tickets SET status = 'cancelled' WHERE id = $1`, [walkIn.ticketId]);

  const cookie = await patientCookie(HARI);
  const answer = await callRoute(cancelVisit, { cookie, params: { id: visit.id }, body: {} });
  assert.equal(answer.status, 200);
  const free = await come(1);
  assert.equal(free.mustPay, false);
  await beSeen(free);
  assert.equal((await come(2)).mustPay, true, 'the fee paid for one visit');
});

test('who keeps waiting until the evening has one free visit left', async () => {
  await waitForNobody();
  const next = await come(1);
  assert.equal(next.mustPay, false);
  await beSeen(next);
  assert.equal((await come(2)).mustPay, true);
});
