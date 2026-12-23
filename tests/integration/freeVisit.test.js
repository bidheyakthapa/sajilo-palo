import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { POST as takeBack } from '@/app/api/lab/reports/take-back/route';
import { POST as putBack } from '@/app/api/reception/tickets/[id]/put-back/route';
import { POST as callNext } from '@/app/api/station/call-next/route';
import { POST as didNotCome } from '@/app/api/station/did-not-come/route';
import { POST as leave } from '@/app/api/ticket/[id]/cancel/route';
import { openHospital } from '@/lib/services/openHospital';
import { attachReport, LAB, TODAY } from '@/tests/integration/afterDoctor';
import { callRoute } from '@/tests/integration/callRoute';
import { query, readLastStop, readTicketStatus, scannedCookie, takeNumber } from '@/tests/integration/hospital';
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

setUpTestDatabase('free_visit');
beforeEach(startAgain);

/** Gita had her report on 27 December, and has checked in for it on the 31st. */
async function comeBackForReport() {
  const { ticketId, consultationId, orderId } = await sampleGita('2026-12-27');
  await reportOnDay(5, orderId);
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

/** Gita comes for a check on 29 December, but her report is still not here. */
async function comeBeforeReport() {
  const visit = await sampleGita('2026-12-27');
  await bookReturn(visit.consultationId, '2026-12-29');
  moveClockTo(7 * DAY + 9);
  const { body } = await takeNumber(await scannedCookie(GITA), 'Gita Basnet', 'Medicine');
  assert.equal(body.mustPay, false);
  assert.equal(await readTicketStatus(visit.ticketId), 'waiting_report');
  return { ...visit, newId: body.ticketId };
}

test('a visit before the report is free, and so is the one for the report', async () => {
  const { ticketId, consultationId, orderId, newId } = await comeBeforeReport();
  await query(`UPDATE stops SET status = 'done' WHERE ticket_id = $1`, [newId]);
  await query(`UPDATE tickets SET status = 'done' WHERE id = $1`, [newId]);

  await reportOnDay(8, orderId);
  assert.equal(await readTicketStatus(ticketId), 'waiting_report');
  await bookReturn(consultationId, '2027-01-05');
  moveClockTo(14 * DAY + 9);
  const { body } = await takeNumber(await scannedCookie(GITA), 'Gita Basnet', 'Medicine');
  assert.equal(body.mustPay, false);
  assert.equal(await readTicketStatus(ticketId), 'done');
});

test('a report that arrives while the patient waits for that visit needs no other one', async () => {
  const { ticketId, orderId } = await comeBeforeReport();
  await sitAtLab();
  await attachReport(await staffCookie(LAB), { orderId, result: 'Clear' });
  assert.equal(await readTicketStatus(ticketId), 'done');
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

test('a return visit that is booked after the 30 days is still free', async () => {
  const { ticketId, consultationId, orderId } = await sampleGita(TODAY);
  await query(`UPDATE stations SET status = 'closed' WHERE name = 'Dr. Sharma'`);
  await attachReport(await staffCookie(LAB), { orderId, result: 'Clear' });
  await bookReturn(consultationId, '2027-01-26');
  moveClockTo(34 * DAY);
  await openHospital();
  assert.equal(await readTicketStatus(ticketId), 'waiting_report');

  moveClockTo(35 * DAY + 9);
  const { body } = await takeNumber(await scannedCookie(GITA), 'Gita Basnet', 'Medicine');
  assert.equal(body.mustPay, false);
  assert.equal(await readTicketStatus(ticketId), 'done');
});

test('a report taken back after booking leaves that day free, and the ticket waiting', async () => {
  const { ticketId, consultationId, orderId } = await sampleGita('2026-12-27');
  await reportOnDay(5, orderId);
  await bookReturn(consultationId, '2026-12-31');
  const taken = await callRoute(takeBack, { cookie: await staffCookie(LAB), body: { orderId } });
  assert.equal(taken.status, 200);

  moveClockTo(9 * DAY + 9);
  const { body } = await takeNumber(await scannedCookie(GITA), 'Gita Basnet', 'Medicine');
  assert.equal(body.mustPay, false);
  assert.equal(await readTicketStatus(ticketId), 'waiting_report');
});
