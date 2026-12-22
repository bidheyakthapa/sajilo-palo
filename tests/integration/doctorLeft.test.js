import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { POST as settle } from '@/app/api/payment/route';
import { POST as checkIn } from '@/app/api/reception/check-in/route';
import { GET as listChoices } from '@/app/api/reception/choices/route';
import { POST as putBack } from '@/app/api/reception/tickets/[id]/put-back/route';
import { POST as back } from '@/app/api/station/back/route';
import { POST as callNext } from '@/app/api/station/call-next/route';
import { POST as leave } from '@/app/api/station/leave/route';
import { POST as anotherDay } from '@/app/api/ticket/[id]/another-day/route';
import { POST as otherDoctor } from '@/app/api/ticket/[id]/other-doctor/route';
import { GET as readTicket } from '@/app/api/ticket/[id]/route';
import { callRoute } from '@/tests/integration/callRoute';
import { press, SHARMA, startFresh } from '@/tests/integration/doctor';
import { book, idOf, query, readLastStop } from '@/tests/integration/hospital';
import { moveClockTo, patientCookie, staffCookie } from '@/tests/integration/signIn';
import { setUpTestDatabase } from '@/tests/integration/testDatabase';

/*
 * A follow-up whose own doctor goes home before they are in the line, or after they missed it.
 */
setUpTestDatabase('doctor_left');

const HARI = '9800000002';
const APPOINTMENT = '2026-12-22T05:15:00.000Z'; // 11:00
const RECEPTION = '2001';

beforeEach(async () => {
  await startFresh();
  await query('DELETE FROM payments');
  await query(`UPDATE appointments SET status = 'cancelled'`);
  await book({
    patient: 'Hari Shrestha',
    doctor: 'Dr. Sharma',
    startsAt: APPOINTMENT,
    kind: 'follow_up',
  });
});

const onTicket = (route, cookie, id, body) => callRoute(route, { cookie, body, params: { id } });
const leaveSharma = async () => press(leave, await staffCookie(SHARMA));
const readChoices = async () =>
  (await callRoute(listChoices, { cookie: await staffCookie(RECEPTION) })).body;

async function checkInHari(more = {}) {
  const body = {
    patientId: await idOf('patients', 'Hari Shrestha'),
    departmentId: await idOf('departments', 'Medicine'),
    hasCard: false,
    ...more,
  };
  return (await press(checkIn, await staffCookie(RECEPTION), body)).body.ticketId;
}

async function pay(ticketId) {
  const { id, station } = await readLastStop(ticketId);
  const cookie = await staffCookie(station === 'Window 1' ? '3001' : '3002');
  await press(callNext, cookie);
  return (await press(settle, cookie, { stopId: id, status: 'paid' })).body;
}

test('the doctor leaves while the patient pays: nobody moves them, and both screens ask', async () => {
  const ticketId = await checkInHari();
  await leaveSharma();
  assert.equal((await pay(ticketId)).goTo, 'reception');
  assert.equal((await readLastStop(ticketId)).department, 'Payment');

  const phone = await patientCookie(HARI);
  const { body } = await onTicket(readTicket, phone, ticketId);
  assert.deepEqual([body.place, body.choice.doctorName], [null, 'Dr. Sharma']);
  assert.deepEqual(
    (await readChoices()).map((choice) => choice.ticketId),
    [ticketId],
  );

  assert.equal((await onTicket(otherDoctor, phone, ticketId, {})).status, 200);
  const stop = await readLastStop(ticketId);
  assert.ok(stop.department === 'Medicine' && stop.station !== 'Dr. Sharma');
  assert.equal(stop.due_at.toISOString(), APPOINTMENT);
  assert.deepEqual(await readChoices(), []);
});

test('if the doctor comes back first, the patient who paid is in their line', async () => {
  const ticketId = await checkInHari();
  await leaveSharma();
  await pay(ticketId);
  await press(back, await staffCookie(SHARMA));
  const { station, status } = await readLastStop(ticketId);
  assert.deepEqual([station, status], ['Dr. Sharma', 'waiting']);
});

test('someone who said at check-in that another doctor is fine is not asked again', async () => {
  await leaveSharma();
  const ticketId = await checkInHari({ acceptsOtherDoctor: true });
  assert.notEqual((await pay(ticketId)).goTo, 'reception');
  const stop = await readLastStop(ticketId);
  assert.ok(stop.department === 'Medicine' && stop.station !== 'Dr. Sharma');
  assert.equal(stop.due_at.toISOString(), APPOINTMENT);
  assert.deepEqual(await readChoices(), []);
});

test('reception puts back a missed follow-up whose doctor has gone home', async () => {
  const ticketId = await checkInHari();
  await pay(ticketId);
  await query(`UPDATE stops SET status = 'missed' WHERE ticket_id = $1 AND status = 'waiting'`, [
    ticketId,
  ]);
  await query(`UPDATE tickets SET status = 'missed' WHERE id = $1`, [ticketId]);
  await leaveSharma();
  assert.deepEqual(await readChoices(), []);

  moveClockTo(60);
  const reception = await staffCookie(RECEPTION);
  const { status, body } = await onTicket(putBack, reception, ticketId, {});
  assert.deepEqual([status, body.goTo], [200, null]);
  assert.equal((await readChoices()).length, 1);

  await onTicket(otherDoctor, reception, ticketId, {});
  const stop = await readLastStop(ticketId);
  assert.ok(stop.station !== 'Dr. Sharma' && stop.status === 'waiting');
  assert.deepEqual([stop.due_at, stop.sort_time.toISOString()], [null, '2026-12-22T05:56:00.000Z']);
});

// The last one, because the next morning frees every desk.
test('another day is free, even when it is after the 7 days', async () => {
  const ticketId = await checkInHari();
  await leaveSharma();
  await pay(ticketId);
  // Tuesday 5 January at 10:00, which is 14 days later.
  const startsAt = '2027-01-05T04:15:00.000Z';
  const phone = await patientCookie(HARI);
  assert.equal((await onTicket(anotherDay, phone, ticketId, { startsAt })).status, 200);
  const [{ covers_until: coversUntil }] = await query('SELECT covers_until FROM payments');
  assert.equal(coversUntil, '2027-01-05');

  moveClockTo(14 * 24 * 60 - 45);
  const nextTicketId = await checkInHari();
  assert.equal((await readLastStop(nextTicketId)).station, 'Dr. Sharma');
  assert.equal((await query('SELECT 1 FROM payments')).length, 1);
});
