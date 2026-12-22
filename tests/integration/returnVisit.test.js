import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { GET as readTicket } from '@/app/api/ticket/[id]/route';
import { POST as callNext } from '@/app/api/station/call-next/route';
import { POST as didNotCome } from '@/app/api/station/did-not-come/route';
import { POST as leave } from '@/app/api/ticket/[id]/cancel/route';
import { POST as putBack } from '@/app/api/reception/tickets/[id]/put-back/route';
import { POST as undo } from '@/app/api/reception/tickets/[id]/undo/route';
import { timeInNepal } from '@/db/seed/dates';
import { openHospital } from '@/lib/services/openHospital';
import {
  addAfterDoctor,
  attachReport,
  LAB,
  labCookieOnDay,
  sampleNext,
  TODAY,
} from '@/tests/integration/afterDoctor';
import { callRoute } from '@/tests/integration/callRoute';
import {
  book,
  query,
  readLastStop,
  readTicketStatus,
  scannedCookie,
  sendEveryoneHome,
  takeNumber,
} from '@/tests/integration/hospital';
import { moveClockTo, patientCookie, staffCookie } from '@/tests/integration/signIn';
import { setUpTestDatabase } from '@/tests/integration/testDatabase';

setUpTestDatabase('return_visit');
beforeEach(async () => {
  moveClockTo(0);
  await sitAtLab();
  await sendEveryoneHome();
  await query(`UPDATE tickets SET status = 'done' WHERE status = 'waiting_report'`);
  await query(`UPDATE appointments SET status = 'cancelled'`);
});

const GITA = '9800000003';
const DAY = 24 * 60;

/** Goes back to the first morning, when the lab had someone at its desk. */
async function sitAtLab() {
  await query(`UPDATE settings SET value = $1 WHERE key = 'last_opened_on'`, [TODAY]);
  await query(
    `UPDATE stations SET status = 'open', staff_id = (SELECT id FROM staff WHERE staff_no = $1)
     WHERE name = 'Lab 1'`,
    [LAB],
  );
}

async function openNextDay() {
  moveClockTo(DAY);
  await openHospital();
}

function bookReturn(consultationId, day) {
  const startsAt = timeInNepal(day, '11:00');
  return book({
    patient: 'Gita Basnet',
    doctor: 'Dr. Sharma',
    startsAt,
    kind: 'follow_up',
    consultationId,
  });
}

async function sampleGita(day) {
  const visit = await addAfterDoctor({ patient: 'Gita Basnet', at: 'Lab 1', tests: ['Blood culture'] });
  await sampleNext(await staffCookie(LAB), [day]);
  return { ...visit, orderId: visit.orderIds[0] };
}

test('the story of a 5-day report: home, ready, a free visit after 9 days, same doctor', async () => {
  const { ticketId, consultationId, orderId } = await sampleGita('2026-12-27');
  moveClockTo(DAY);
  await openHospital();
  assert.equal(await readTicketStatus(ticketId), 'waiting_report');

  await attachReport(await labCookieOnDay(5), { orderId, result: 'No bacteria' });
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
  moveClockTo(0);
  await sitAtLab();

  const quick = await addAfterDoctor(gita);
  await sampleNext(lab, [TODAY]);
  await attachReport(lab, { orderId: quick.orderIds[0], result: 'Clear' });
  assert.equal((await readLastStop(quick.ticketId)).station, 'Dr. Sharma');
  await leaveLine(quick.ticketId);
  await openNextDay();
  assert.equal(await readTicketStatus(quick.ticketId), 'waiting_report');
});

/** Gita had her report on 27 December, and has checked in for it on the 31st. */
async function comeBackForReport() {
  const { ticketId, consultationId, orderId } = await sampleGita('2026-12-27');
  await attachReport(await labCookieOnDay(5), { orderId, result: 'Clear' });
  await bookReturn(consultationId, '2026-12-31');
  moveClockTo(9 * DAY + 9);
  const { body } = await takeNumber(await scannedCookie(GITA), 'Gita Basnet', 'Medicine');
  assert.deepEqual([body.mustPay, await readTicketStatus(ticketId)], [false, 'done']);
  return { oldId: ticketId, newId: body.ticketId, consultationId };
}

test('a return visit without a doctor does not use up the free visit', async () => {
  const { oldId, newId, consultationId } = await comeBackForReport();
  moveClockTo(10 * DAY);
  await openHospital();
  assert.equal(await readTicketStatus(newId), 'missed');
  assert.equal(await readTicketStatus(oldId), 'waiting_report');

  await bookReturn(consultationId, '2027-01-05');
  moveClockTo(14 * DAY + 9);
  const { body } = await takeNumber(await scannedCookie(GITA), 'Gita Basnet', 'Medicine');
  assert.equal(body.mustPay, false);
});

test('two missed calls keep the return visit free, until reception puts the patient back', async () => {
  const { oldId, newId } = await comeBackForReport();
  const doctor = await staffCookie('1002');
  await callRoute(callNext, { cookie: doctor, body: {} });
  for (let call = 0; call < 2; call += 1) {
    const { id: stopId, status } = await readLastStop(newId);
    if (status === 'waiting') await callRoute(callNext, { cookie: doctor, body: {} });
    await callRoute(didNotCome, { cookie: doctor, body: { stopId } });
  }
  assert.equal(await readTicketStatus(newId), 'missed');
  assert.equal(await readTicketStatus(oldId), 'waiting_report');

  const cookie = await staffCookie('2001');
  await callRoute(putBack, { cookie, params: { id: newId }, body: {} });
  assert.equal(await readTicketStatus(newId), 'active');
  assert.equal(await readTicketStatus(oldId), 'done');
});

test('leaving the line of a return visit keeps it free', async () => {
  const { oldId, newId } = await comeBackForReport();
  await callRoute(leave, { cookie: await patientCookie(GITA), params: { id: newId }, body: {} });
  assert.equal(await readTicketStatus(oldId), 'waiting_report');
});

test('a ticket never closes while its report is missing, however late it is', async () => {
  const { ticketId, orderId } = await sampleGita('2027-01-21');
  for (const days of [31, 60]) {
    moveClockTo(days * DAY);
    await openHospital();
    assert.equal(await readTicketStatus(ticketId), 'waiting_report');
  }
  await attachReport(await staffCookie(LAB), { orderId, result: 'Clear' });
  moveClockTo(61 * DAY);
  await openHospital();
  assert.equal(await readTicketStatus(ticketId), 'waiting_report');
});

test('a ticket stays open for a return visit that is booked after the 30 days', async () => {
  const { ticketId, consultationId, orderId } = await sampleGita(TODAY);
  await query(`UPDATE stations SET status = 'closed' WHERE name = 'Dr. Sharma'`);
  await attachReport(await staffCookie(LAB), { orderId, result: 'Clear' });
  await bookReturn(consultationId, '2027-01-26');
  moveClockTo(32 * DAY);
  await openHospital();
  assert.equal(await readTicketStatus(ticketId), 'waiting_report');
});

test('the 30 days to come back count from the last report', async () => {
  const { ticketId, orderId } = await sampleGita('2027-01-10');
  await attachReport(await labCookieOnDay(20), { orderId, result: 'Clear' });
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
