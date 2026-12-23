import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { POST as letGo } from '@/app/api/admin/doctors/[id]/left/route';
import { GET as listChoices } from '@/app/api/reception/choices/route';
import { POST as settle } from '@/app/api/payment/route';
import { POST as give } from '@/app/api/pharmacy/route';
import { POST as callNext } from '@/app/api/station/call-next/route';
import { POST as leaveForToday } from '@/app/api/station/leave/route';
import { POST as anotherDay } from '@/app/api/ticket/[id]/another-day/route';
import { GET as readTicket } from '@/app/api/ticket/[id]/route';
import { GET as readSummary } from '@/app/api/visits/[id]/route';
import { minutesBefore } from '@/db/seed/dates';
import { insertRow } from '@/db/seed/rows';
import { getPool } from '@/lib/db/pool';
import { adminCookie, agree } from '@/tests/integration/admin/adminHelpers';
import { addMedicine, callToDesk, PHARMACY } from '@/tests/integration/afterDoctor';
import { callRoute } from '@/tests/integration/callRoute';
import { KARKI, press, startFresh, THAPA } from '@/tests/integration/doctor';
import {
  idOf,
  putInLine,
  query,
  readLastStop,
  readTicketStatus,
} from '@/tests/integration/hospital';
import { patientCookie, staffCookie } from '@/tests/integration/signIn';
import { NOW, setUpTestDatabase } from '@/tests/integration/testDatabase';

// Hari waits for Dr. Sharma, his own doctor. Then Dr. Sharma leaves the hospital for good, and
// nobody else of Medicine is here. Dr. Karki takes the bookings on other days.
setUpTestDatabase('left_for_good');
let ticketId;

beforeEach(async () => {
  await startFresh();
  await query(`UPDATE appointments SET status = 'cancelled'`);
  const visit = { patient: 'Hari Shrestha', at: 'Dr. Sharma', canMove: false };
  ({ ticketId } = await putInLine({ ...visit, ticket: { kind: 'follow_up' } }));
});

/** The second time, Dr. Sharma has left already, and only the line is still there. */
async function letSharmaGo() {
  for (const staffNo of [KARKI, THAPA]) await press(leaveForToday, await staffCookie(staffNo));
  const params = { id: String(await idOf('stations', 'Dr. Sharma')) };
  const cookie = await adminCookie();
  await agree((body) => callRoute(letGo, { cookie, params, body }));
  await query(`UPDATE stops SET status = 'cancelled' WHERE ticket_id = $1 AND status = 'waiting'`, [
    ticketId,
  ]);
}

const onPhone = async (route, body) =>
  callRoute(route, { cookie: await patientCookie('9800000002'), params: { id: ticketId }, body });
const readBooked = () =>
  query(`SELECT stations.name, stays_free, from_consultation_id FROM appointments
    JOIN stations ON stations.id = station_id WHERE appointments.status = 'booked'`);

test('a follow-up is offered another doctor on another day, and the visit stays free', async () => {
  await letSharmaGo();
  const { choice } = (await onPhone(readTicket)).body;
  assert.deepEqual([choice.hasOtherDoctor, choice.nextDoctorName], [false, 'Dr. Karki']);
  const reception = await callRoute(listChoices, { cookie: await staffCookie('2001') });
  assert.equal(reception.body[0].nextDoctorName, 'Dr. Karki');
  assert.equal(reception.body[0].nextFreeTime, choice.nextFreeTime);

  assert.equal((await onPhone(anotherDay, { startsAt: choice.nextFreeTime })).status, 200);
  const [visit] = await readBooked();
  assert.deepEqual([visit.name, visit.stays_free], ['Dr. Karki', true]);
});

/** Dr. Sharma saw Hari an hour ago, and the report is ready now. */
async function giveReport() {
  const [{ id: stopId }] = await query(
    `UPDATE stops SET status = 'done', called_at = $2, started_at = $2, finished_at = $2
     WHERE ticket_id = $1 RETURNING id`,
    [ticketId, minutesBefore(NOW, 60)],
  );
  const { id: consultationId } = await insertRow(getPool(), 'consultations', { stop_id: stopId });
  await insertRow(getPool(), 'lab_orders', {
    consultation_id: consultationId,
    test_id: await idOf('tests', 'Blood count'),
    status: 'reported',
    result: 'Normal',
    reported_at: minutesBefore(NOW, 20),
  });
  return consultationId;
}

/** Reception presses the button with Dr. Karki. Returns what the clerk reads. */
async function chooseAtReception() {
  const cookie = await staffCookie('2001');
  const [{ nextDoctorName, nextFreeTime: startsAt }] = (await callRoute(listChoices, { cookie })).body;
  assert.equal(nextDoctorName, 'Dr. Karki');
  const answer = await callRoute(anotherDay, { cookie, params: { id: ticketId }, body: { startsAt } });
  assert.equal(answer.status, 200);
  return answer.body.next;
}

test('someone with a report too, and everybody is told the name of the new doctor', async () => {
  const consultationId = await giveReport();
  await letSharmaGo();
  assert.match(await chooseAtReception(), /^M\d+ can go home, and comes back to see Dr\. Karki for free\.$/);

  const [visit] = await readBooked();
  assert.deepEqual([visit.name, visit.from_consultation_id], ['Dr. Karki', consultationId]);
  assert.equal(await readTicketStatus(ticketId), 'waiting_report');

  const { report } = (await onPhone(readTicket)).body.afterDoctor;
  const summary = (await onPhone(readSummary)).body;
  for (const { doctorName, isOtherDoctor } of [report.nextVisit, summary.nextVisit]) {
    assert.deepEqual([doctorName, isOtherDoctor], ['Dr. Karki', true]);
  }
});

test('with medicine to fetch first, the phone and the pharmacy name the new doctor as well', async () => {
  await addMedicine(await giveReport(), 'Mouthwash');
  await letSharmaGo();
  assert.match(await chooseAtReception(), /^Send M\d+ to Window \d\.$/);
  const { steps } = (await onPhone(readTicket)).body.afterDoctor.steps;
  assert.equal(steps.at(-1).title, 'See Dr. Karki');

  const { id: stopId, station } = await readLastStop(ticketId);
  const clerk = await staffCookie(station === 'Window 1' ? '3001' : '3002');
  await press(callNext, clerk);
  assert.equal((await press(settle, clerk, { stopId, status: 'paid' })).status, 200);

  const pharmacy = await staffCookie(PHARMACY);
  const current = await callToDesk(pharmacy);
  const medicines = current.work.medicines.map(({ id }) => ({ id, isTicked: true }));
  const { body } = await press(give, pharmacy, { stopId: current.stopId, medicines });
  assert.match(body.message, /can go home, and comes back to see Dr\. Karki for free\.$/);
});
