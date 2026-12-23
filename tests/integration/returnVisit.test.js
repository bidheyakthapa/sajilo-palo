import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { POST as undo } from '@/app/api/reception/tickets/[id]/undo/route';
import { POST as leave } from '@/app/api/ticket/[id]/cancel/route';
import { GET as readTicket } from '@/app/api/ticket/[id]/route';
import { openHospital } from '@/lib/services/openHospital';
import { addAfterDoctor, attachReport, LAB, sampleNext, TODAY } from '@/tests/integration/afterDoctor';
import { callRoute } from '@/tests/integration/callRoute';
import { query, readLastStop, readTicketStatus, scannedCookie, takeNumber } from '@/tests/integration/hospital';
import { moveClockTo, patientCookie, staffCookie } from '@/tests/integration/signIn';
import {
  bookReturn,
  DAY,
  GITA,
  reportOnDay,
  sampleGita,
  startAgain,
} from '@/tests/integration/slowReport';
import { setUpTestDatabase } from '@/tests/integration/testDatabase';

setUpTestDatabase('return_visit');
beforeEach(startAgain);

async function openNextDay() {
  moveClockTo(DAY);
  await openHospital();
}

test('the story of a 5-day report: home, ready, a free visit after 9 days, same doctor', async () => {
  const { ticketId, consultationId, orderId } = await sampleGita('2026-12-27');
  moveClockTo(DAY);
  await openHospital();
  assert.equal(await readTicketStatus(ticketId), 'waiting_report');

  await reportOnDay(5, orderId);
  const phone = { cookie: await patientCookie(GITA), params: { id: ticketId } };
  const { report } = (await callRoute(readTicket, phone)).body.afterDoctor;
  assert.deepEqual([report.isReady, report.doctorName], [true, 'Dr. Sharma']);
  assert.equal(await readTicketStatus(ticketId), 'waiting_report');

  await bookReturn(consultationId, '2026-12-31');
  moveClockTo(9 * DAY + 9);
  const { body } = await takeNumber(await scannedCookie(GITA), 'Gita Basnet', 'Medicine');
  assert.deepEqual([body.mustPay, body.goTo], [false, 'Room 2, Dr. Sharma']);
  assert.equal(await readTicketStatus(ticketId), 'done');
});

test('a report that came too late for the doctor gives a free visit too, and undo keeps it', async () => {
  const { ticketId, consultationId, orderId } = await sampleGita(TODAY);
  await query(`UPDATE stations SET status = 'closed' WHERE name = 'Dr. Sharma'`);
  await attachReport(await staffCookie(LAB), { orderId, result: 'Clear' });
  await bookReturn(consultationId, '2027-01-05');

  moveClockTo(14 * DAY + 9);
  const { body } = await takeNumber(await scannedCookie(GITA), 'Gita Basnet', 'Medicine');
  assert.equal(body.mustPay, false);
  const cookie = await staffCookie('2001');
  await callRoute(undo, { cookie, params: { id: body.ticketId }, body: {} });
  assert.equal(await readTicketStatus(ticketId), 'waiting_report');
});

test('someone who was back in line when the doctor went home can come again the next day', async () => {
  const { ticketId, orderId } = await sampleGita(TODAY);
  await attachReport(await staffCookie(LAB), { orderId, result: 'Clear' });
  assert.equal((await readLastStop(ticketId)).station, 'Dr. Sharma');
  moveClockTo(DAY);
  await openHospital();
  assert.equal(await readTicketStatus(ticketId), 'waiting_report');
});

test('someone who missed their call at the pharmacy still gets their slow report', async () => {
  const { ticketId } = await sampleGita('2026-12-27');
  await query(`UPDATE tickets SET status = 'missed' WHERE id = $1`, [ticketId]);
  moveClockTo(DAY);
  await openHospital();
  assert.equal(await readTicketStatus(ticketId), 'waiting_report');
});

test('leaving the pharmacy or the doctor early keeps the free visit for a report', async () => {
  const cookie = await patientCookie(GITA);
  const leaveLine = (id) => callRoute(leave, { cookie, params: { id }, body: {} });
  const lab = await staffCookie(LAB);
  const gita = { patient: 'Gita Basnet', at: 'Lab 1', tests: ['Blood culture'] };

  const slow = await addAfterDoctor({ ...gita, medicines: ['Mouthwash'] });
  await sampleNext(lab, ['2026-12-27']);
  assert.equal((await readLastStop(slow.ticketId)).department, 'Pharmacy');
  assert.equal((await leaveLine(slow.ticketId)).status, 200);
  assert.equal(await readTicketStatus(slow.ticketId), 'waiting_report');
  await openNextDay();
  assert.equal(await readTicketStatus(slow.ticketId), 'waiting_report');

  await startAgain();
  const quick = await addAfterDoctor(gita);
  await sampleNext(lab, [TODAY]);
  await attachReport(lab, { orderId: quick.orderIds[0], result: 'Clear' });
  assert.equal((await readLastStop(quick.ticketId)).station, 'Dr. Sharma');
  await leaveLine(quick.ticketId);
  await openNextDay();
  assert.equal(await readTicketStatus(quick.ticketId), 'waiting_report');
});

test('the 30 days to come back count from the last report', async () => {
  const { ticketId, orderId } = await sampleGita('2027-01-10');
  await reportOnDay(20, orderId);
  for (const [days, status] of [
    [31, 'waiting_report'],
    [50, 'waiting_report'],
    [51, 'done'],
  ]) {
    moveClockTo(days * DAY);
    await openHospital();
    assert.equal(await readTicketStatus(ticketId), status);
  }
});
