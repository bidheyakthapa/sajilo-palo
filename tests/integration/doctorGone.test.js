import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { GET as listChoices } from '@/app/api/reception/choices/route';
import { POST as putBack } from '@/app/api/reception/tickets/[id]/put-back/route';
import { POST as leave } from '@/app/api/station/leave/route';
import { POST as anotherDay } from '@/app/api/ticket/[id]/another-day/route';
import { POST as otherDoctor } from '@/app/api/ticket/[id]/other-doctor/route';
import { GET as readTicket } from '@/app/api/ticket/[id]/route';
import { minutesBefore } from '@/db/seed/dates';
import { callRoute } from '@/tests/integration/callRoute';
import { press, SHARMA, startFresh } from '@/tests/integration/doctor';
import {
  book,
  putInLine,
  query,
  readLastStop,
  readTicketStatus,
} from '@/tests/integration/hospital';
import { patientCookie, staffCookie } from '@/tests/integration/signIn';
import { NOW, setUpTestDatabase } from '@/tests/integration/testDatabase';

setUpTestDatabase('doctor_gone');

const HARI = '9800000002';
let ticketId;

beforeEach(setUpHari);

/** Hari has a follow-up with Dr. Sharma at 10:30, is in the line, and Dr. Sharma leaves. */
async function setUpHari() {
  await startFresh();
  await query(`UPDATE appointments SET status = 'cancelled'`);
  const dueAt = minutesBefore(NOW, 11);
  const { id } = await book({
    patient: 'Hari Shrestha',
    doctor: 'Dr. Sharma',
    startsAt: dueAt,
    kind: 'follow_up',
  });
  await query(`UPDATE appointments SET status = 'arrived' WHERE id = $1`, [id]);
  ({ ticketId } = await putInLine({
    patient: 'Hari Shrestha',
    at: 'Dr. Sharma',
    joinedAt: minutesBefore(NOW, 15),
    dueAt,
    ticket: { kind: 'follow_up', appointment_id: id, arrivedAt: minutesBefore(NOW, 15) },
  }));
  await press(leave, await staffCookie(SHARMA));
}

const call = (route, cookie, body) => callRoute(route, { cookie, body, params: { id: ticketId } });
const readNewVisit = () =>
  query(`SELECT appointments.*, stations.name FROM appointments
     JOIN stations ON stations.id = station_id WHERE appointments.status = 'booked'`);

/** Dr. Sharma saw Hari an hour ago, and the report he asked for is here. */
async function giveReport() {
  const [{ id: stopId }] = await query(
    `INSERT INTO stops (ticket_id, department_id, station_id, status, joined_at, sort_time,
       can_move, predicted_minutes, finished_at)
     SELECT ticket_id, department_id, station_id, 'done', joined_at, sort_time, false, 6, $2
     FROM stops WHERE ticket_id = $1 RETURNING id`,
    [ticketId, minutesBefore(NOW, 60)],
  );
  const [{ id: consultationId }] = await query(
    'INSERT INTO consultations (stop_id) VALUES ($1) RETURNING id',
    [stopId],
  );
  await query(
    `INSERT INTO lab_orders (consultation_id, test_id, status, result, reported_at)
     VALUES ($1, 1, 'reported', 'Normal', $2)`,
    [consultationId, minutesBefore(NOW, 20)],
  );
  return consultationId;
}

test('the phone and reception both see that the patient must choose', async () => {
  const { body } = await call(readTicket, await patientCookie(HARI));
  assert.deepEqual([body.status, body.place], ['active', null]);
  assert.equal(body.choice.doctorName, 'Dr. Sharma');
  assert.deepEqual([body.choice.isReportReady, body.choice.wasInLine], [false, true]);
  const choices = (await callRoute(listChoices, { cookie: await staffCookie('2001') })).body;
  assert.deepEqual(
    choices.map(({ patientName, doctorName }) => [patientName, doctorName]),
    [['Hari Shrestha', 'Dr. Sharma']],
  );
  assert.equal(choices[0].nextFreeTime, body.choice.nextFreeTime);
});

test('another doctor today: the patient keeps the place they had', async () => {
  const { status, body } = await call(otherDoctor, await patientCookie(HARI), {});
  assert.equal(status, 200);
  const stop = await readLastStop(ticketId);
  assert.ok(stop.station !== 'Dr. Sharma' && stop.status === 'waiting');
  assert.ok(body.goTo.includes(stop.station));
  assert.deepEqual(stop.sort_time, minutesBefore(NOW, 11));
  assert.equal((await call(otherDoctor, await patientCookie(HARI), {})).status, 409);
});

test('another day: the time that was shown is booked with the same doctor', async () => {
  const cookie = await patientCookie(HARI);
  const startsAt = (await call(readTicket, cookie)).body.choice.nextFreeTime;
  assert.equal((await call(anotherDay, cookie, { startsAt })).status, 200);
  const [visit] = await readNewVisit();
  assert.deepEqual([visit.name, visit.kind], ['Dr. Sharma', 'follow_up']);
  assert.equal(visit.starts_at.toISOString(), startsAt);
  assert.equal(await readTicketStatus(ticketId), 'cancelled');

  // The page that is still open must not send them to take a new number.
  assert.equal((await call(readTicket, cookie)).body.bookedFor, startsAt);
  await query(`UPDATE appointments SET status = 'cancelled' WHERE id = $1`, [visit.id]);
  assert.equal((await call(readTicket, cookie)).body.bookedFor, null);
});

test('reception can choose for someone without a phone', async () => {
  const { status } = await call(otherDoctor, await staffCookie('2001'), {});
  assert.equal(status, 200);
  assert.equal((await readLastStop(ticketId)).status, 'waiting');
});

test('a patient with a report keeps a free visit when they choose another day', async () => {
  await giveReport();
  const cookie = await patientCookie(HARI);
  const startsAt = (await call(readTicket, cookie)).body.choice.nextFreeTime;
  assert.equal((await call(anotherDay, cookie, { startsAt })).status, 200);
  assert.equal(await readTicketStatus(ticketId), 'waiting_report');
  const [fee] = await query('SELECT covers_until FROM payments WHERE ticket_id = $1', [ticketId]);
  assert.equal(fee.covers_until, '2026-12-29');
  assert.ok((await readNewVisit())[0].from_consultation_id > 0);
});

test('medicine that waited for the doctor is paid for and given before they go home', async () => {
  const consultationId = await giveReport();
  await query(
    `INSERT INTO prescriptions (consultation_id, medicine_id, morning, day, night, days)
     VALUES ($1, 1, true, false, false, 3)`,
    [consultationId],
  );
  const cookie = await staffCookie('2001');
  const [{ nextFreeTime: startsAt }] = (await callRoute(listChoices, { cookie })).body;
  const { status, body } = await call(anotherDay, cookie, { startsAt });
  assert.equal(status, 200);
  assert.match(body.next, /^Send M\d+ to Window \d\.$/);
  assert.equal((await readLastStop(ticketId)).department, 'Payment');
  assert.equal((await readNewVisit()).length, 1);
});

test('nobody chooses for another family, or a time that is not free', async () => {
  assert.equal((await call(otherDoctor, await patientCookie('9800000001'), {})).status, 404);
  const taken = await call(anotherDay, await patientCookie(HARI), {
    startsAt: '2026-12-27T20:00:00.000Z',
  });
  assert.deepEqual([taken.status, taken.body.error.code], [409, 'time_taken']);
  assert.equal(await readTicketStatus(ticketId), 'active');
});

test('another day stays free only if today was free, and no other visit becomes free', async () => {
  const startsAt = '2027-01-05T04:15:00.000Z';
  for (const [coversUntil, staysFree] of [
    ['2026-12-21', false],
    ['2026-12-22', true],
  ]) {
    await setUpHari();
    await query(`UPDATE payments SET covers_until = $1 WHERE reason = 'ticket'`, [coversUntil]);
    const answer = await call(anotherDay, await patientCookie(HARI), { startsAt });
    assert.equal(answer.status, 200);
    assert.equal((await readNewVisit())[0].stays_free, staysFree);
    const [fee] = await query('SELECT covers_until FROM payments WHERE ticket_id = $1', [ticketId]);
    assert.equal(fee.covers_until, coversUntil);
  }
});

test('someone who chose another doctor is not asked again after they are put back', async () => {
  await call(otherDoctor, await patientCookie(HARI), {});
  const { station } = await readLastStop(ticketId);
  await query(`UPDATE stops SET status = 'missed' WHERE ticket_id = $1 AND status = 'waiting'`, [
    ticketId,
  ]);
  await query(`UPDATE tickets SET status = 'missed' WHERE id = $1`, [ticketId]);
  const { status, body } = await call(putBack, await staffCookie('2001'), {});
  assert.equal(status, 200);
  assert.notEqual(body.goTo, null);
  assert.equal((await readLastStop(ticketId)).status, 'waiting');
  assert.equal((await call(readTicket, await patientCookie(HARI))).body.choice, null);
  assert.notEqual(station, 'Dr. Sharma');
});

test('a request that skips the page cannot book a visit 100 years ahead', async () => {
  const startsAt = '2126-01-08T04:15:00.000Z'; // a Tuesday, 10:00, when Dr. Sharma works
  const { status, body } = await call(anotherDay, await patientCookie(HARI), { startsAt });
  assert.deepEqual([status, body.error.message], [400, 'Pick a day within one year.']);
  assert.deepEqual(await readNewVisit(), []);
});
