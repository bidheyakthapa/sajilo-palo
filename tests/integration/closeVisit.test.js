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
import { NOW, setUpTestDatabase } from '@/tests/integration/testDatabase';

setUpTestDatabase('close_visit');
beforeEach(async () => {
  moveClockTo(0);
  await sendEveryoneHome();
  await query('DELETE FROM payments');
  await query('UPDATE tickets SET appointment_id = NULL');
  await query('DELETE FROM appointments');
});

const HARI = '9800000002';

/** Hari came some weeks ago for a test. He has a return visit today, and checks in for it. */
async function checkInForReport(labOrder) {
  const arrivedAt = timeInNepal('2026-12-01', '10:30');
  const visit = {
    patient: 'Hari Shrestha',
    department: 'Medicine',
    visitDate: '2026-12-01',
    arrivedAt,
  };
  const old = await addTicket(getPool(), { ...visit, status: 'waiting_report' });
  const seen = {
    ticketId: old.id,
    doctor: 'Dr. Thapa',
    endedAt: arrivedAt,
    minutes: 10,
    summary: '',
  };
  const { id: consultationId } = await addFinishedVisit(getPool(), seen);
  await insertRow(getPool(), 'lab_orders', {
    consultation_id: consultationId,
    test_id: await idOf('tests', 'Blood culture'),
    expected_on: '2026-12-06',
    ...labOrder,
  });
  const appointment = await book({
    patient: 'Hari Shrestha',
    doctor: 'Dr. Thapa',
    kind: 'follow_up',
    startsAt: timeInNepal('2026-12-22', '11:10'),
    consultationId,
  });
  const cookie = await scannedCookie(HARI);
  const { body } = await takeNumber(cookie, 'Hari Shrestha', 'Medicine');
  assert.equal(body.mustPay, false);
  assert.equal(await readTicketStatus(old.id), 'done');
  return { oldId: old.id, ticketId: body.ticketId, appointmentId: appointment.id, cookie };
}

async function readAppointment(id) {
  return (await query('SELECT status FROM appointments WHERE id = $1', [id]))[0].status;
}

test('leaving after the doctor ends the visit as done, and gives no second free visit', async () => {
  const visit = await checkInForReport({
    status: 'reported',
    result: 'Clear',
    reported_at: timeInNepal('2026-12-06', '12:00'),
  });
  const { id: doctorStopId } = await readLastStop(visit.ticketId);
  await query(
    `UPDATE stops SET status = 'done', called_at = $2, started_at = $2, finished_at = $2 WHERE id = $1`,
    [doctorStopId, NOW],
  );
  await insertRow(getPool(), 'consultations', { stop_id: doctorStopId });
  await query(
    `INSERT INTO stops (ticket_id, department_id, joined_at, sort_time, can_move, predicted_minutes)
     VALUES ($1, $2, $3, $3, true, 3)`,
    [visit.ticketId, await idOf('departments', 'Payment'), NOW],
  );

  const { cookie, ticketId } = visit;
  assert.equal(
    (await callRoute(cancel, { cookie, params: { id: ticketId }, body: {} })).status,
    200,
  );
  assert.equal((await readLastStop(ticketId)).status, 'cancelled');
  assert.equal(await readTicketStatus(ticketId), 'done');
  assert.equal(await readTicketStatus(visit.oldId), 'done');
  assert.equal(await readAppointment(visit.appointmentId), 'arrived');
});

test('undo keeps the free visit, even when the slow report is still missing', async () => {
  const visit = await checkInForReport({ status: 'sampled' });
  const reception = await staffCookie('2001');
  const params = { id: visit.ticketId };
  assert.equal((await callRoute(undo, { cookie: reception, params, body: {} })).status, 200);
  assert.equal(await readTicketStatus(visit.oldId), 'waiting_report');
  assert.equal(await readAppointment(visit.appointmentId), 'booked');

  const again = await takeNumber(visit.cookie, 'Hari Shrestha', 'Medicine');
  assert.equal(again.body.mustPay, false);
});
