import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { DELETE as removeLeave } from '@/app/api/admin/doctors/[id]/leave/[leaveId]/route';
import { POST as addLeave } from '@/app/api/admin/doctors/[id]/leave/route';
import { POST as settle } from '@/app/api/payment/route';
import { POST as checkIn } from '@/app/api/reception/check-in/route';
import { GET as listChoices } from '@/app/api/reception/choices/route';
import { POST as back } from '@/app/api/station/back/route';
import { POST as callNext } from '@/app/api/station/call-next/route';
import { POST as pause } from '@/app/api/station/pause/route';
import { POST as anotherDay } from '@/app/api/ticket/[id]/another-day/route';
import { GET as readTicket } from '@/app/api/ticket/[id]/route';
import { timeInNepal } from '@/db/seed/dates';
import { agree, readDoctor } from '@/tests/integration/admin/adminHelpers';
import { callRoute } from '@/tests/integration/callRoute';
import { press, saveVisit, SHARMA, startFresh, startNext } from '@/tests/integration/doctor';
import {
  book,
  idOf,
  putInLine,
  query,
  readLastStop,
  readTicketStatus,
} from '@/tests/integration/hospital';
import { moveClockTo, patientCookie, staffCookie } from '@/tests/integration/signIn';
import { setUpTestDatabase } from '@/tests/integration/testDatabase';

/*
 * Nobody is put in the line of a doctor who has gone. Dr. Lama is the only eye doctor, and works
 * until 2:00. Whoever is still paying then is asked to come on another day, which is free.
 */
setUpTestDatabase('everyone_gone');

const TODAY = '2026-12-22';
const HARI = '9800000002';
const RECEPTION = '2001';
const LAMA = '1008';

beforeEach(async () => {
  await startFresh();
  await query('UPDATE tickets SET appointment_id = NULL');
  await query('DELETE FROM appointments');
  await query('DELETE FROM payments');
  await query(`DELETE FROM leaves WHERE station_id IN
    (SELECT id FROM stations WHERE name IN ('Dr. Lama', 'Dr. Sharma'))`);
});

function comeAt(clock) {
  moveClockTo((timeInNepal(TODAY, clock) - timeInNepal(TODAY, '10:41')) / 60_000);
}

async function checkInAtReception(patient, department) {
  const patientId = await idOf('patients', patient);
  const body = { patientId, departmentId: await idOf('departments', department), hasCard: false };
  return press(checkIn, await staffCookie(RECEPTION), body);
}

async function pay(ticketId) {
  const { id, station } = await readLastStop(ticketId);
  const cookie = await staffCookie(station === 'Window 1' ? '3001' : '3002');
  await press(callNext, cookie);
  return (await press(settle, cookie, { stopId: id, status: 'paid' })).body.goTo;
}

/** Hari checks in for Eye, and pays when Dr. Lama has gone. */
async function payTooLate({ kind, comes = '13:20' } = {}) {
  const startsAt = timeInNepal(TODAY, '13:30');
  if (kind) await book({ patient: 'Hari Shrestha', doctor: 'Dr. Lama', startsAt, kind });
  comeAt(comes);
  const { body } = await checkInAtReception('Hari Shrestha', 'Eye');
  comeAt('14:10');
  assert.equal(await pay(body.ticketId), 'reception');
  return body.ticketId;
}

const readChoices = async () =>
  (await callRoute(listChoices, { cookie: await staffCookie(RECEPTION) })).body;
const onPhone = async (route, id, body) =>
  callRoute(route, { cookie: await patientCookie(HARI), body, params: { id } });

for (const kind of [undefined, 'booking', 'follow_up']) {
  test(`${kind ?? 'walk-in'}: who pays after the last doctor left picks a free day`, async () => {
    const ticketId = await payTooLate({ kind });
    assert.equal((await readLastStop(ticketId)).department, 'Payment');
    const [choice] = await readChoices();
    assert.deepEqual([choice.ticketId, choice.hasOtherDoctor], [ticketId, false]);
    assert.equal(choice.doctorName, kind === 'follow_up' ? 'Dr. Lama' : null);
    assert.equal(choice.departmentName, 'Eye');

    const startsAt = (await onPhone(readTicket, ticketId)).body.choice.nextFreeTime;
    assert.equal(startsAt, choice.nextFreeTime);
    assert.equal((await onPhone(anotherDay, ticketId, { startsAt })).status, 200);
    const [visit] = await query(`SELECT * FROM appointments WHERE status = 'booked'`);
    assert.deepEqual([visit.kind, visit.stays_free], ['follow_up', true]);
    assert.equal(visit.starts_at.toISOString(), startsAt);
    assert.equal(await readTicketStatus(ticketId), 'cancelled');
    assert.deepEqual(await readChoices(), []);
  });
}

test('a follow-up who pays late does not make the doctor count as here', async () => {
  await payTooLate({ kind: 'follow_up' });
  comeAt('15:30');
  const { status, body } = await checkInAtReception('Gita Basnet', 'Eye');
  assert.deepEqual([status, body.error.code], [409, 'no_doctor_today']);
});

test('a patient sent to a second clinic keeps the first visit when they pay too late', async () => {
  comeAt('13:40');
  const { ticketId } = await putInLine({ patient: 'Hari Shrestha', at: 'Dr. Sharma' });
  const sharma = await staffCookie(SHARMA);
  const sendToId = await idOf('departments', 'Eye');
  await saveVisit(sharma, await startNext(sharma), { sendToId });
  comeAt('14:10');
  assert.equal(await pay(ticketId), 'reception');
  const [choice] = await readChoices();
  assert.deepEqual([choice.doctorName, choice.departmentName], [null, 'Eye']);
  const { nextFreeTime: startsAt } = choice;
  assert.equal((await onPhone(anotherDay, ticketId, { startsAt })).status, 200);
  assert.equal(await readTicketStatus(ticketId), 'done');
  const [visit] = await query(`SELECT * FROM appointments WHERE status = 'booked'`);
  assert.deepEqual([visit.from_consultation_id, visit.stays_free], [null, true]);
});

test('someone who can see anyone is in the line again when a doctor comes back', async () => {
  comeAt('13:20');
  const { body } = await checkInAtReception('Hari Shrestha', 'Eye');
  await query(`UPDATE stations SET status = 'closed' WHERE name = 'Dr. Lama'`);
  assert.equal(await pay(body.ticketId), 'reception');
  assert.equal((await press(back, await staffCookie(LAMA))).status, 200);
  assert.equal((await readLastStop(body.ticketId)).station, 'Dr. Lama');
});

test('on leave, "I am back" is refused, and the follow-up keeps the choice', async () => {
  const admin = await staffCookie('9001');
  const sharma = await staffCookie(SHARMA);
  const { ticketId } = await putInLine({
    patient: 'Hari Shrestha',
    at: 'Dr. Sharma',
    canMove: false,
    ticket: { kind: 'follow_up' },
  });
  const before = await readLastStop(ticketId);
  const params = { id: String(await idOf('stations', 'Dr. Sharma')) };
  const days = { fromDate: TODAY, toDate: TODAY };
  const send = (more) => callRoute(addLeave, { cookie: admin, params, body: { ...days, ...more } });
  assert.equal((await agree(send)).answer.status, 200);
  assert.equal((await readChoices()).length, 1);

  await press(pause, sharma);
  const refused = await press(back, sharma);
  assert.deepEqual(
    [refused.status, refused.body.error.message],
    [409, 'You are on leave today. Ask the admin to remove the leave first.'],
  );
  assert.equal((await readChoices()).length, 1);

  // When the admin removes the leave, the patient has the very same place again.
  await query(`UPDATE stations SET status = 'open' WHERE name = 'Dr. Sharma'`);
  const [leave] = (await readDoctor(admin, 'Dr. Sharma')).leaves;
  const which = { ...params, leaveId: String(leave.id) };
  await callRoute(removeLeave, { cookie: admin, method: 'DELETE', params: which });
  assert.deepEqual(await readLastStop(ticketId), before);
  assert.deepEqual(await readChoices(), []);
});
