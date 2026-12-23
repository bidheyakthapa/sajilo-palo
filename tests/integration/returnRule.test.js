import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { GET as listReports } from '@/app/api/lab/reports/route';
import { POST as takeBack } from '@/app/api/lab/reports/take-back/route';
import { POST as undo } from '@/app/api/reception/tickets/[id]/undo/route';
import { POST as callNext } from '@/app/api/station/call-next/route';
import { POST as leave } from '@/app/api/ticket/[id]/cancel/route';
import { GET as readVisit } from '@/app/api/visits/[id]/route';
import { openHospital } from '@/lib/services/openHospital';
import { addAfterDoctor, attachReport, LAB, sampleNext } from '@/tests/integration/afterDoctor';
import { callRoute } from '@/tests/integration/callRoute';
import { readLastStop, readTicketStatus } from '@/tests/integration/hospital';
import { moveClockTo, patientCookie, staffCookie } from '@/tests/integration/signIn';
import {
  bookReturn,
  comeBack,
  DAY,
  GITA,
  reportOnDay,
  sampleGita,
  seeDoctor,
  sitAtLab,
  startAgain,
} from '@/tests/integration/slowReport';
import { setUpTestDatabase } from '@/tests/integration/testDatabase';

setUpTestDatabase('return_rule');
beforeEach(startAgain);

/** Opens the hospital some days later, just before 11:00. */
async function onDay(days) {
  moveClockTo(days * DAY + 9);
  await openHospital();
}

async function giveReport(day = '2026-12-27') {
  const visit = await sampleGita(day);
  await reportOnDay(5, visit.orderId);
  return visit;
}

const ENDINGS = {
  'reception undoes the check-in': async (id) =>
    callRoute(undo, { cookie: await staffCookie('2001'), params: { id }, body: {} }),
  'she leaves the line': async (id) =>
    callRoute(leave, { cookie: await patientCookie(GITA), params: { id }, body: {} }),
  'the day ends': () => onDay(15),
};

for (const [ending, end] of Object.entries(ENDINGS)) {
  test(`one report gives one free visit, also when she comes again and ${ending}`, async () => {
    const { ticketId, consultationId } = await giveReport();
    for (const day of ['2026-12-31', '2027-01-05']) await bookReturn(consultationId, day);

    await onDay(9);
    const first = await comeBack();
    assert.equal(first.mustPay, false);
    await seeDoctor(first.newId);

    await onDay(14);
    const second = await comeBack();
    assert.equal(second.mustPay, true);
    await end(second.newId);
    assert.equal(await readTicketStatus(ticketId), 'done');
  });
}

test('the 30 days count again from a return visit on which no doctor saw her', async () => {
  const { ticketId, consultationId } = await giveReport();
  await bookReturn(consultationId, '2027-01-28');
  await onDay(37);
  assert.equal((await comeBack()).mustPay, false);

  await onDay(38);
  assert.equal(await readTicketStatus(ticketId), 'waiting_report');
  await bookReturn(consultationId, '2027-02-02');
  await onDay(42);
  assert.equal((await comeBack()).mustPay, false);
});

test('a wrong report can be taken back while she waits for the return visit', async () => {
  const { ticketId, consultationId, orderId } = await giveReport();
  await bookReturn(consultationId, '2026-12-31');
  await onDay(9);
  const { newId } = await comeBack();
  assert.equal(await readTicketStatus(ticketId), 'done');

  await sitAtLab();
  const lab = await staffCookie(LAB);
  const { sent } = (await callRoute(listReports, { cookie: lab })).body;
  assert.ok(sent.some((report) => report.orderId === orderId));
  assert.equal((await callRoute(takeBack, { cookie: lab, body: { orderId } })).status, 200);

  const phone = { cookie: await patientCookie(GITA), params: { id: ticketId } };
  assert.equal((await callRoute(readVisit, phone)).body.reports[0].result, null);
  assert.equal(await readTicketStatus(ticketId), 'waiting_report');
  assert.equal((await readLastStop(newId)).status, 'waiting'); // she keeps her place

  await attachReport(lab, { orderId, result: 'The right one' });
  assert.equal(await readTicketStatus(ticketId), 'done');
});

test('a report that a doctor has seen cannot be taken back while another is missing', async () => {
  const lab = await staffCookie(LAB);
  const tests = ['Blood count', 'Blood culture'];
  const gita = await addAfterDoctor({ patient: 'Gita Basnet', at: 'Lab 1', tests });
  await sampleNext(lab, ['2026-12-24', '2026-12-30']);
  const [countId, cultureId] = gita.orderIds;
  await reportOnDay(2, countId);
  await bookReturn(gita.consultationId, '2026-12-29');
  await onDay(7);
  await seeDoctor((await comeBack()).newId);

  await sitAtLab();
  const cookie = await staffCookie(LAB);
  const listed = async () =>
    (await callRoute(listReports, { cookie })).body.sent.map(({ orderId }) => orderId);
  const press = (orderId) => callRoute(takeBack, { cookie, body: { orderId } });
  assert.deepEqual(await listed(), []);
  const { status, body } = await press(countId);
  assert.deepEqual([status, body.error.code], [409, 'doctor_has_it']);

  // The doctor has not seen the second one, so that one is still free to take back.
  await attachReport(cookie, { orderId: cultureId, result: 'Of someone else' });
  assert.deepEqual(await listed(), [cultureId]);
  assert.equal((await press(cultureId)).status, 200);
  assert.equal(await readTicketStatus(gita.ticketId), 'waiting_report');
});

test('a report that came while she waits can be taken back, but not after the call', async () => {
  const { ticketId, consultationId, orderId } = await sampleGita('2026-12-30');
  await bookReturn(consultationId, '2026-12-29');
  await onDay(7);
  await comeBack();
  await sitAtLab();
  const lab = await staffCookie(LAB);
  const press = () => callRoute(takeBack, { cookie: lab, body: { orderId } });

  await attachReport(lab, { orderId, result: 'Of someone else' });
  assert.equal(await readTicketStatus(ticketId), 'done');
  assert.equal((await press()).status, 200);
  assert.equal(await readTicketStatus(ticketId), 'waiting_report');

  await attachReport(lab, { orderId, result: 'Of someone else' });
  await callRoute(callNext, { cookie: await staffCookie('1002'), body: {} });
  const { status, body } = await press();
  assert.deepEqual([status, body.error.code], [409, 'doctor_has_it']);
});
