import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { POST as cancel } from '@/app/api/ticket/[id]/cancel/route';
import { POST as undo } from '@/app/api/reception/tickets/[id]/undo/route';
import { timeInNepal } from '@/db/seed/dates';
import { insertRow } from '@/db/seed/rows';
import { addFinishedVisit, addTicket } from '@/db/seed/tickets';
import { getPool } from '@/lib/db/pool';
import { callRoute } from '@/tests/integration/callRoute';
import {
  book,
  idOf,
  query,
  readLastStop,
  readTicketStatus,
  scannedCookie,
  sendEveryoneHome,
  takeNumber,
} from '@/tests/integration/hospital';
import { moveClockTo, staffCookie } from '@/tests/integration/signIn';
import { setUpTestDatabase } from '@/tests/integration/testDatabase';

setUpTestDatabase('appointment_check_in');
beforeEach(async () => {
  moveClockTo(0); // Tuesday 22 December, 10:41
  await sendEveryoneHome();
  await query('DELETE FROM payments');
  await query('UPDATE tickets SET appointment_id = NULL');
  await query('DELETE FROM appointments');
});

const HARI = '9800000002';
const TODAY = '2026-12-22';

async function readAppointment(id) {
  return (await query('SELECT status FROM appointments WHERE id = $1', [id]))[0].status;
}

/** A visit to Dr. Thapa some days ago. With `report`, its test took days. */
async function addEarlierVisit({ day, fee = 'paid', report = false }) {
  const arrivedAt = timeInNepal(day, '10:30');
  const visit = {
    patient: 'Hari Shrestha',
    department: 'Medicine',
    visitDate: day,
    arrivedAt,
    fee,
  };
  const ticket = await addTicket(getPool(), {
    ...visit,
    status: report ? 'waiting_report' : 'done',
  });
  const endedAt = timeInNepal(day, '11:00');
  const seen = { ticketId: ticket.id, doctor: 'Dr. Thapa', endedAt, minutes: 10, summary: '' };
  const consultation = await addFinishedVisit(getPool(), seen);
  if (report) {
    await insertRow(getPool(), 'lab_orders', {
      consultation_id: consultation.id,
      test_id: await idOf('tests', 'Blood culture'),
      status: 'reported',
      expected_on: '2026-12-15',
      result: 'Clear',
      reported_at: timeInNepal('2026-12-15', '12:00'),
    });
  }
  return { ticketId: ticket.id, consultationId: consultation.id };
}

const followUp = (startsAt, consultationId) =>
  book({
    patient: 'Hari Shrestha',
    doctor: 'Dr. Thapa',
    kind: 'follow_up',
    startsAt,
    consultationId,
  });

test('a booking of today is used by itself, and the fee still has to be paid', async () => {
  const booking = await book({
    patient: 'Hari Shrestha',
    doctor: 'Dr. Karki',
    startsAt: timeInNepal(TODAY, '11:00'),
  });
  const { body } = await takeNumber(await scannedCookie(HARI), 'Hari Shrestha', 'Medicine');
  assert.deepEqual([body.mustPay, body.lateNote], [true, null]);
  assert.equal(await readAppointment(booking.id), 'arrived');
  const [ticket] = await query('SELECT kind, appointment_id FROM tickets WHERE id = $1', [
    body.ticketId,
  ]);
  assert.deepEqual(ticket, { kind: 'booking', appointment_id: booking.id });
});

test('for 10:31, all of 10:41 is on time, and one minute more is late', async () => {
  const cookie = await scannedCookie(HARI);
  await book({
    patient: 'Hari Shrestha',
    doctor: 'Dr. Karki',
    startsAt: timeInNepal(TODAY, '10:31'),
  });
  const onTime = (await takeNumber(cookie, 'Hari Shrestha', 'Medicine')).body;
  assert.equal(onTime.lateNote, null);
  await callRoute(cancel, { cookie, params: { id: onTime.ticketId }, body: {} });

  await book({
    patient: 'Hari Shrestha',
    doctor: 'Dr. Karki',
    startsAt: timeInNepal(TODAY, '10:30'),
  });
  const late = (await takeNumber(cookie, 'Hari Shrestha', 'Medicine')).body;
  assert.equal(
    late.lateNote,
    'You came more than 10 minutes late, so you are in the walk-in line.',
  );
});

test('a covered follow-up skips the window and joins the line of their own doctor', async () => {
  const { consultationId } = await addEarlierVisit({ day: '2026-12-15' });
  const startsAt = timeInNepal(TODAY, '11:10');
  await followUp(startsAt, consultationId);
  const { body } = await takeNumber(await scannedCookie(HARI), 'Hari Shrestha', 'Medicine');
  assert.deepEqual([body.mustPay, body.goTo], [false, 'Room 3, Dr. Thapa']);
  const stop = await readLastStop(body.ticketId);
  assert.deepEqual([stop.can_move, stop.predicted_minutes], [false, 6]);
  assert.deepEqual([stop.sort_time, stop.due_at], [startsAt, startsAt]);
});

test('a follow-up more than 7 days after paying pays again', async () => {
  const { consultationId } = await addEarlierVisit({ day: '2026-12-14' });
  await followUp(timeInNepal(TODAY, '11:10'), consultationId);
  const { body } = await takeNumber(await scannedCookie(HARI), 'Hari Shrestha', 'Medicine');
  assert.equal(body.mustPay, true);
});

test('a visit for a slow report is free, closes the old ticket, and undo opens it again', async () => {
  const earlier = await addEarlierVisit({ day: '2026-12-01', report: true });
  const appointment = await followUp(timeInNepal(TODAY, '11:10'), earlier.consultationId);
  const { body } = await takeNumber(await scannedCookie(HARI), 'Hari Shrestha', 'Medicine');
  assert.deepEqual([body.mustPay, body.goTo], [false, 'Room 3, Dr. Thapa']);
  assert.equal(await readTicketStatus(earlier.ticketId), 'done');

  const reception = await staffCookie('2001');
  const undone = await callRoute(undo, {
    cookie: reception,
    params: { id: body.ticketId },
    body: {},
  });
  assert.equal(undone.status, 200);
  assert.equal(await readTicketStatus(earlier.ticketId), 'waiting_report');
  assert.equal(await readAppointment(appointment.id), 'booked');
});

test('a phone cannot check in a follow-up whose doctor is away', async () => {
  const { consultationId } = await addEarlierVisit({ day: '2026-12-15' });
  await followUp(timeInNepal(TODAY, '11:10'), consultationId);
  await query(`UPDATE stations SET status = 'closed' WHERE name = 'Dr. Thapa'`);
  const { status, body } = await takeNumber(await scannedCookie(HARI), 'Hari Shrestha', 'Medicine');
  await query(`UPDATE stations SET status = 'open' WHERE name = 'Dr. Thapa'`);
  assert.deepEqual(
    [status, body.error.message],
    [409, 'Dr. Thapa is not here today. Please ask at reception.'],
  );
});

test('someone who paid and comes back the same day does not pay again', async () => {
  await addEarlierVisit({ day: TODAY });
  const { body } = await takeNumber(await scannedCookie(HARI), 'Hari Shrestha', 'Medicine');
  assert.equal(body.mustPay, false);
  assert.match(body.goTo, /^Room/);
});

test('a walk-in on another day pays, even if a follow-up would be covered', async () => {
  await addEarlierVisit({ day: '2026-12-20' });
  const { body } = await takeNumber(await scannedCookie(HARI), 'Hari Shrestha', 'Medicine');
  assert.equal(body.mustPay, true);
});

test('a clinic without a fee sends the patient straight to the doctor', async () => {
  await query(`UPDATE departments SET ticket_fee = 0 WHERE name = 'Medicine'`);
  const { body } = await takeNumber(await scannedCookie(HARI), 'Hari Shrestha', 'Medicine');
  await query(`UPDATE departments SET ticket_fee = 500 WHERE name = 'Medicine'`);
  assert.equal(body.mustPay, false);
});
