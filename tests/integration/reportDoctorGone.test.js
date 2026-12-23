import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { POST as settle } from '@/app/api/payment/route';
import { POST as giveMedicine } from '@/app/api/pharmacy/route';
import { POST as callNext } from '@/app/api/station/call-next/route';
import { POST as anotherDay } from '@/app/api/ticket/[id]/another-day/route';
import { POST as otherDoctor } from '@/app/api/ticket/[id]/other-doctor/route';
import { GET as readTicket } from '@/app/api/ticket/[id]/route';
import {
  addAfterDoctor,
  attachReport,
  callToDesk,
  LAB,
  PHARMACY,
  sampleNext,
  TODAY,
} from '@/tests/integration/afterDoctor';
import { callRoute } from '@/tests/integration/callRoute';
import { KARKI, press, readDoctor, startFresh } from '@/tests/integration/doctor';
import { book, query, readLastStop, readTicketStatus } from '@/tests/integration/hospital';
import { patientCookie, staffCookie } from '@/tests/integration/signIn';
import { setUpTestDatabase } from '@/tests/integration/testDatabase';

/*
 * Gita waits for a report, and Dr. Sharma has gone home when it comes. Other doctors are here,
 * so she chooses: one of them today, or Dr. Sharma on another day.
 */
setUpTestDatabase('report_doctor_gone');

const GITA = '9800000003';
let visit;
let lab;
let phone;

beforeEach(async () => {
  await startFresh();
  await query(`UPDATE appointments SET status = 'cancelled'`);
  await query(`UPDATE stations SET status = 'closed' WHERE name IN ('Dr. Sharma', 'Dr. Thapa')`);
  lab = await staffCookie(LAB);
  phone = await patientCookie(GITA);
});

async function reportComes({ isKept = false } = {}) {
  const medicines = isKept ? ['Paracetamol 500 mg'] : [];
  const tests = ['Blood count'];
  visit = await addAfterDoctor({ patient: 'Gita Basnet', at: 'Lab 1', tests, medicines, isKept });
  await sampleNext(lab, [TODAY]);
  return (await attachReport(lab, { orderId: visit.orderIds[0], result: 'Normal' })).body.message;
}

const call = (route, body) =>
  callRoute(route, { cookie: phone, body, params: { id: visit.ticketId } });

async function chooseAnotherDay() {
  const { choice } = (await call(readTicket)).body;
  assert.equal(choice.doctorName, 'Dr. Sharma');
  assert.equal((await call(anotherDay, { startsAt: choice.nextFreeTime })).status, 200);
  return choice.nextFreeTime;
}

const readBooked = () =>
  query(`SELECT starts_at AS at FROM appointments WHERE status = 'booked' ORDER BY id`);

test('another doctor sees the patient today, with the report', async () => {
  const message = await reportComes();
  assert.match(message, /^Dr. Sharma has left. Send M\d+ to reception to choose/);
  assert.equal(await readTicketStatus(visit.ticketId), 'active');

  assert.equal((await call(otherDoctor, {})).status, 200);
  assert.equal((await readLastStop(visit.ticketId)).station, 'Dr. Karki');
  const karki = await staffCookie(KARKI);
  await press(callNext, karki);
  const { current } = await readDoctor(karki);
  assert.equal(current.visitType, 'Back with a report');
  assert.deepEqual(
    current.reports.map(({ name }) => name),
    ['Blood count'],
  );
});

test('whoever chose another day goes home, although the doctor has come back', async () => {
  await reportComes({ isKept: true });
  await chooseAnotherDay();
  await query(`UPDATE stations SET status = 'open' WHERE name = 'Dr. Sharma'`);

  const paying = await readLastStop(visit.ticketId);
  assert.equal(paying.department, 'Payment');
  const clerk = await staffCookie(paying.station === 'Window 1' ? '3001' : '3002');
  await press(callNext, clerk);
  await press(settle, clerk, { stopId: paying.id, status: 'paid' });
  const pharmacy = await staffCookie(PHARMACY);
  const { stopId, work } = await callToDesk(pharmacy);
  const medicines = work.medicines.map(({ id }) => ({ id, isTicked: true }));
  const { body } = await press(giveMedicine, pharmacy, { stopId, medicines });
  assert.match(body.message, /can go home, and comes back to Dr. Sharma for free/);
  assert.equal(await readTicketStatus(visit.ticketId), 'waiting_report');
});

test('another day replaces the visit that the doctor booked', async () => {
  await reportComes();
  const startsAt = new Date('2026-12-29T04:15:00.000Z');
  const { consultationId } = visit;
  const doctor = 'Dr. Sharma';
  await book({ patient: 'Gita Basnet', doctor, startsAt, kind: 'follow_up', consultationId });
  await query(`UPDATE consultations SET follow_up_date = '2026-12-29' WHERE id = $1`, [
    consultationId,
  ]);
  const chosen = await chooseAnotherDay();
  assert.deepEqual(await readBooked(), [{ at: new Date(chosen) }]);
  assert.equal(await readTicketStatus(visit.ticketId), 'waiting_report');
});
