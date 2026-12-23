import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { POST as moveRoute } from '@/app/api/appointments/[id]/move/route';
import { GET as upcomingRoute } from '@/app/api/appointments/route';
import { POST as takeBackRoute } from '@/app/api/lab/reports/take-back/route';
import { GET as readyRoute } from '@/app/api/reception/ready-reports/route';
import { POST as bookRoute } from '@/app/api/return-visits/[id]/route';
import { POST as callNextRoute } from '@/app/api/station/call-next/route';
import { openHospital } from '@/lib/services/openHospital';
import { LAB } from '@/tests/integration/afterDoctor';
import { callRoute } from '@/tests/integration/callRoute';
import { query, readTicketStatus, scannedCookie, takeNumber } from '@/tests/integration/hospital';
import { moveClockTo, patientCookie, staffCookie } from '@/tests/integration/signIn';
import {
  bookReturn,
  DAY,
  GITA,
  reportOnDay,
  sampleGita,
  sitAtLab,
  startAgain,
} from '@/tests/integration/slowReport';
import { setUpTestDatabase } from '@/tests/integration/testDatabase';

// Gita sees Dr. Sharma on Tuesday 22 December, 10:41. Her blood culture is due on the 27th.
setUpTestDatabase('report_stories');
beforeEach(startAgain);

const at = (date) => new Date(`${date}T11:00:00+05:45`);

async function book(ticketId, date) {
  const cookie = await patientCookie(GITA);
  return callRoute(bookRoute, { cookie, params: { id: ticketId }, body: { startsAt: at(date) } });
}

/** Opens the hospital on a later day at 10:50 and checks Gita in with her phone. */
async function comeOnDay(days) {
  moveClockTo(days * DAY + 9);
  await openHospital();
  return (await takeNumber(await scannedCookie(GITA), 'Gita Basnet', 'Medicine')).body;
}

async function isOnReadyList() {
  const cookie = await staffCookie('2001');
  const { body } = await callRoute(readyRoute, { cookie, search: 'search=gita' });
  return body.some(({ name }) => name === 'Gita Basnet');
}

test('the lab takes the report back, and the patient comes anyway: free, now and the next time', async () => {
  const { ticketId, orderId } = await sampleGita('2026-12-27');
  await reportOnDay(5, orderId);
  assert.equal((await book(ticketId, '2026-12-29')).status, 200);
  const lab = await staffCookie(LAB);
  assert.equal((await callRoute(takeBackRoute, { cookie: lab, body: { orderId } })).status, 200);

  const visit = await comeOnDay(7);
  assert.deepEqual([visit.mustPay, visit.goTo], [false, 'Room 2, Dr. Sharma']);
  assert.equal(await readTicketStatus(ticketId), 'waiting_report');

  await sitAtLab();
  await reportOnDay(8, orderId);
  assert.equal((await book(ticketId, '2027-01-05')).status, 200);
  assert.equal((await comeOnDay(14)).mustPay, false);
});

test('after a follow-up before the report, the patient can still pick a time for it', async () => {
  const { ticketId, consultationId, orderId } = await sampleGita('2026-12-27');
  await bookReturn(consultationId, '2026-12-24');
  assert.equal((await comeOnDay(2)).mustPay, false);

  await sitAtLab();
  await reportOnDay(5, orderId);
  assert.equal(await isOnReadyList(), true);
  assert.equal((await book(ticketId, '2027-01-05')).status, 200);
  assert.equal(await isOnReadyList(), false);
  assert.equal((await comeOnDay(14)).mustPay, false);
});

test('someone who checked in but saw no doctor can pick a new time, free again', async () => {
  const { ticketId, orderId } = await sampleGita('2026-12-27');
  await reportOnDay(5, orderId);
  await book(ticketId, '2026-12-29');
  assert.equal((await comeOnDay(7)).mustPay, false);
  assert.equal(await readTicketStatus(ticketId), 'done');

  moveClockTo(8 * DAY);
  await openHospital();
  assert.equal(await isOnReadyList(), true);
  assert.equal((await book(ticketId, '2027-01-05')).status, 200);
  assert.equal((await comeOnDay(14)).mustPay, false);
});

test('once the doctor has begun the return visit, there is no second free one', async () => {
  const { ticketId, orderId } = await sampleGita('2026-12-27');
  await reportOnDay(5, orderId);
  await book(ticketId, '2026-12-29');
  const { ticketId: newTicketId } = await comeOnDay(7);
  const doctor = { cookie: await staffCookie('1002'), body: {} };
  assert.equal((await callRoute(callNextRoute, doctor)).status, 200);
  await query(
    `UPDATE stops SET status = 'done', started_at = called_at, finished_at = called_at
     WHERE ticket_id = $1 AND status = 'called'`,
    [newTicketId],
  );

  moveClockTo(8 * DAY);
  await openHospital();
  assert.equal(await isOnReadyList(), false);
  const { status, body } = await book(ticketId, '2027-01-05');
  assert.deepEqual([status, body.error.code], [409, 'no_return_visit']);
});

test('a return visit that moves far beyond 30 days stays free', async () => {
  const { ticketId, orderId } = await sampleGita('2026-12-27');
  await reportOnDay(5, orderId);
  assert.equal((await book(ticketId, '2027-01-21')).status, 200);

  moveClockTo(29 * DAY); // Wednesday 20 January
  await openHospital();
  const cookie = await patientCookie(GITA);
  const [{ id }] = (await callRoute(upcomingRoute, { cookie })).body;
  const move = { cookie, params: { id }, body: { startsAt: at('2027-02-16') } };
  assert.equal((await callRoute(moveRoute, move)).status, 200);

  moveClockTo(45 * DAY);
  await openHospital();
  assert.equal(await readTicketStatus(ticketId), 'waiting_report');
  assert.equal((await comeOnDay(56)).mustPay, false);
});
