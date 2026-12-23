import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { GET as readVisit } from '@/app/api/visits/[id]/route';
import { openHospital } from '@/lib/services/openHospital';
import { callRoute } from '@/tests/integration/callRoute';
import { attachReport, LAB } from '@/tests/integration/afterDoctor';
import {
  readDoctor,
  saveVisit,
  SHARMA,
  startFresh,
  startNext,
  undoVisit,
} from '@/tests/integration/doctor';
import { query, readTicketStatus } from '@/tests/integration/hospital';
import { moveClockTo, patientCookie, staffCookie } from '@/tests/integration/signIn';
import {
  bookReturn,
  comeBack,
  DAY,
  GITA,
  sampleGita,
  startAgain,
} from '@/tests/integration/slowReport';
import { setUpTestDatabase } from '@/tests/integration/testDatabase';

/*
 * Gita's report is late. She comes for a check-up on 29 December, and Dr. Sharma books the next
 * visit then. It must follow the first visit, because that one keeps it free.
 */
setUpTestDatabase('late_report');

const FIRST = '2027-01-12T04:15:00.000Z'; // Tuesday 12 January, 10:00
const SECOND = '2027-01-12T04:30:00.000Z';
let visit;
let cookie;
let stopId;

beforeEach(async () => {
  await startFresh();
  await startAgain();
  // Each test goes back to 22 December, so the visits of the last one must not look newer.
  await query(`UPDATE stops SET finished_at = finished_at - interval '60 days'`);
  visit = await sampleGita('2026-12-31');
  await bookReturn(visit.consultationId, '2026-12-29');
  await goToDay(7);
  assert.equal((await comeBack()).mustPay, false);
  cookie = await staffCookie(SHARMA);
  stopId = await startNext(cookie);
});

async function goToDay(days) {
  moveClockTo(days * DAY);
  await openHospital();
}

const readBooked = () =>
  query(
    `SELECT starts_at AS at, from_consultation_id AS "from" FROM appointments
     WHERE status = 'booked' AND patient_id = (SELECT id FROM patients WHERE name = 'Gita Basnet')`,
  );

test('the next visit is free when the report comes in between', async () => {
  assert.equal(await readTicketStatus(visit.ticketId), 'waiting_report');
  assert.equal((await saveVisit(cookie, stopId, { followUpAt: FIRST })).status, 200);
  assert.deepEqual(await readBooked(), [{ at: new Date(FIRST), from: visit.consultationId }]);

  await goToDay(10);
  await attachReport(await staffCookie(LAB), { orderId: visit.orderId, result: 'Clear' });
  await goToDay(21);
  assert.equal((await comeBack()).mustPay, false);
  assert.equal(await readTicketStatus(visit.ticketId), 'done');
});

test('undo removes the visit that was booked, although it follows the first visit', async () => {
  await saveVisit(cookie, stopId, { followUpAt: FIRST });
  assert.equal((await undoVisit(cookie, stopId)).status, 200);
  assert.deepEqual(await readBooked(), []);
  assert.equal((await saveVisit(cookie, stopId, { followUpAt: FIRST })).status, 200);
  assert.equal((await readBooked()).length, 1);
});

test('a visit that was booked for the report shows, and is replaced and brought back', async () => {
  // Gita picked this time herself, after the report was late.
  await bookReturn(visit.consultationId, '2027-01-05');
  const before = await readBooked();
  assert.equal((await readDoctor(cookie)).current.returnAt, before[0].at.toISOString());

  await saveVisit(cookie, stopId, { followUpAt: SECOND });
  assert.deepEqual(await readBooked(), [{ at: new Date(SECOND), from: visit.consultationId }]);
  assert.equal((await undoVisit(cookie, stopId)).status, 200);
  assert.deepEqual(await readBooked(), before);
});

test('a visit that is kept stays after an undo', async () => {
  await bookReturn(visit.consultationId, '2027-01-05');
  const before = await readBooked();
  await saveVisit(cookie, stopId, { followUpAt: before[0].at.toISOString() });
  assert.deepEqual(await readBooked(), before);
  await undoVisit(cookie, stopId);
  assert.deepEqual(await readBooked(), before);
});

test('the summary of the check-up and of the first visit both show the next visit', async () => {
  await saveVisit(cookie, stopId, { followUpAt: FIRST });
  const [{ id: checkUpId }] = await query('SELECT ticket_id AS id FROM stops WHERE id = $1', [
    stopId,
  ]);
  moveClockTo(7 * DAY + 1);
  const phone = await patientCookie(GITA);
  for (const id of [checkUpId, visit.ticketId]) {
    const { body } = await callRoute(readVisit, { cookie: phone, params: { id } });
    assert.deepEqual(body.nextVisit, {
      startsAt: FIRST,
      doctorName: 'Dr. Sharma',
      isOtherDoctor: false,
      yearNote: '',
    });
  }
});
