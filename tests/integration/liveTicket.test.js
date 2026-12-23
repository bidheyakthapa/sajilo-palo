import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { POST as callAgain } from '@/app/api/station/call-again/route';
import { POST as callNext } from '@/app/api/station/call-next/route';
import { POST as cancel } from '@/app/api/ticket/[id]/cancel/route';
import { POST as moreTime } from '@/app/api/ticket/[id]/more-time/route';
import { GET as readTicketRoute } from '@/app/api/ticket/[id]/route';
import { GET as listTickets } from '@/app/api/ticket/route';
import { minutesBefore } from '@/db/seed/dates';
import { canTryAgain } from '@/lib/api/canTryAgain';
import { callRoute } from '@/tests/integration/callRoute';
import {
  press,
  readDoctor,
  saveVisit,
  SHARMA,
  startFresh,
  startNext,
  undoVisit,
} from '@/tests/integration/doctor';
import { putInLine, query, readLastStop, readTicketStatus } from '@/tests/integration/hospital';
import { moveClockTo, patientCookie, staffCookie } from '@/tests/integration/signIn';
import { NOW, setUpTestDatabase } from '@/tests/integration/testDatabase';

setUpTestDatabase('live_ticket');
beforeEach(async () => {
  await startFresh();
  await query('DELETE FROM breaks');
});

const SITA = '9800000001';
const SECOND = 1 / 60;
const waiting = (patient, minutes) =>
  putInLine({ patient, at: 'Dr. Sharma', joinedAt: minutesBefore(NOW, minutes) });
const onTicket = (route, cookie, id, body) => callRoute(route, { cookie, body, params: { id } });

test('the ticket shows the place, room, doctor and time, and moves up by itself', async () => {
  const doctor = await staffCookie(SHARMA);
  await waiting('Hari Shrestha', 40);
  await waiting('Gita Basnet', 30);
  await waiting('Laxmi KC', 20);
  const sita = await waiting('Sita Rai', 10);
  const phone = await patientCookie(SITA);
  const stopId = await startNext(doctor);

  const { place } = (await onTicket(readTicketRoute, phone, sita.ticketId)).body;
  assert.deepEqual([place.roomName, place.stationName], ['Room 2', 'Dr. Sharma']);
  assert.equal(place.peopleBefore, 3);
  assert.equal(place.waitMinutes, 30);
  // 10:41 and 30 minutes is 11:11, which is shown as 11:15.
  assert.deepEqual(place.expected, { from: '2026-12-22T05:30:00.000Z', to: null });

  await saveVisit(doctor, stopId);
  assert.equal((await onTicket(readTicketRoute, phone, sita.ticketId)).body.place.peopleBefore, 2);
});

test('a call, a second call and the start of the visit all show on the phone', async () => {
  const doctor = await staffCookie(SHARMA);
  const { ticketId, stopId } = await waiting('Sita Rai', 10);
  const phone = await patientCookie(SITA);
  const read = async () => (await onTicket(readTicketRoute, phone, ticketId)).body.place;
  await press(callNext, doctor);
  const first = await read();
  assert.deepEqual([first.isCalled, first.isBeingSeen, first.minutesToCome], [true, false, 2]);
  assert.equal(first.location, 'First floor, left side');
  moveClockTo(1);
  await press(callAgain, doctor, { stopId });
  assert.ok(new Date((await read()).calledAt) > new Date(first.calledAt));
  await query(`UPDATE stops SET status = 'serving', started_at = now() WHERE id = $1`, [stopId]);
  const seen = await read();
  assert.deepEqual([seen.isCalled, seen.isBeingSeen], [false, true]);
});

test('more time lets two people go first, and does not count as a miss', async () => {
  const doctor = await staffCookie(SHARMA);
  const sita = await waiting('Sita Rai', 40);
  await waiting('Hari Shrestha', 30);
  await waiting('Gita Basnet', 20);
  await waiting('Laxmi KC', 10);
  const phone = await patientCookie(SITA);
  await press(callNext, doctor);
  assert.equal((await onTicket(moreTime, phone, sita.ticketId, {})).status, 200);
  const stop = await readLastStop(sita.ticketId);
  assert.deepEqual([stop.status, stop.misses], ['waiting', 0]);
  assert.equal((await onTicket(readTicketRoute, phone, sita.ticketId)).body.place.peopleBefore, 2);
  assert.equal((await readDoctor(doctor)).current, null);

  await press(callNext, doctor);
  assert.equal((await readDoctor(doctor)).current.name, 'Hari Shrestha');
  assert.equal((await onTicket(moreTime, phone, sita.ticketId, {})).status, 409);
});

test('for 10 seconds after a save the phone says nothing new, and after an undo neither', async () => {
  const doctor = await staffCookie(SHARMA);
  const { ticketId } = await waiting('Sita Rai', 10);
  const phone = await patientCookie(SITA);
  const read = async () => (await onTicket(readTicketRoute, phone, ticketId)).body;
  const stopId = await startNext(doctor);
  const visit = { patientSummary: 'We need a test.', tests: ['Blood count'] };
  await saveVisit(doctor, stopId, visit);

  const during = await read();
  assert.deepEqual([during.status, during.place.isBeingSeen], ['active', true]);
  assert.ok(!JSON.stringify(during).includes('We need a test.'));
  await undoVisit(doctor, stopId);
  moveClockTo(20 * SECOND);
  assert.equal((await read()).place.isBeingSeen, true);

  await saveVisit(doctor, stopId, visit);
  moveClockTo(32 * SECOND);
  const after = await read();
  assert.deepEqual([after.place.kind, after.place.isBeingSeen], ['payment', false]);
});

test('once the next desk calls, the phone shows it at once', async () => {
  const doctor = await staffCookie(SHARMA);
  const { ticketId } = await waiting('Sita Rai', 10);
  await saveVisit(doctor, await startNext(doctor), { medicines: ['ORS'] });
  const { station } = await readLastStop(ticketId);
  await press(callNext, await staffCookie(station === 'Window 1' ? '3001' : '3002'));
  const { place } = (await onTicket(readTicketRoute, await patientCookie(SITA), ticketId)).body;
  assert.deepEqual([place.kind, place.isCalled], ['payment', true]);
});

test('leaving the line closes the ticket, and only its owner can do it', async () => {
  const { ticketId } = await waiting('Sita Rai', 10);
  assert.equal(
    (await onTicket(cancel, await patientCookie('9800000002'), ticketId, {})).status,
    404,
  );
  assert.equal(
    (await onTicket(moreTime, await patientCookie('9800000002'), ticketId, {})).status,
    404,
  );
  assert.equal((await onTicket(cancel, await patientCookie(SITA), ticketId, {})).status, 200);
  assert.equal(await readTicketStatus(ticketId), 'cancelled');
});

test('the home page keeps a visit that ended at home for the same 10 seconds', async () => {
  const doctor = await staffCookie(SHARMA);
  const { ticketId } = await waiting('Sita Rai', 10);
  const cookie = await patientCookie(SITA);
  await saveVisit(doctor, await startNext(doctor));
  const [ticket] = (await callRoute(listTickets, { cookie })).body;
  assert.deepEqual(
    [ticket.id, ticket.status, ticket.place.isBeingSeen],
    [ticketId, 'active', true],
  );
  moveClockTo(11 * SECOND);
  assert.deepEqual((await callRoute(listTickets, { cookie })).body, []);
});

test('an old link or the ticket of someone else offers no "Try again"', async () => {
  const { ticketId } = await waiting('Sita Rai', 10);
  const hari = await patientCookie('9800000002');
  for (const id of [ticketId, 999_999, 'abc']) {
    const { status, body } = await onTicket(readTicketRoute, hari, id);
    assert.equal(body.error.message, 'We could not find this ticket.');
    assert.equal(canTryAgain({ status }), false);
  }
});
