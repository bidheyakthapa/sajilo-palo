import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { POST as addLeave } from '@/app/api/admin/doctors/[id]/leave/route';
import { POST as letDoctorGo } from '@/app/api/admin/doctors/[id]/left/route';
import { GET as listChoices } from '@/app/api/reception/choices/route';
import { POST as back } from '@/app/api/station/back/route';
import { POST as callNext } from '@/app/api/station/call-next/route';
import { POST as leave } from '@/app/api/station/leave/route';
import { POST as anotherDay } from '@/app/api/ticket/[id]/another-day/route';
import { GET as readTicket } from '@/app/api/ticket/[id]/route';
import { timeInNepal } from '@/db/seed/dates';
import { openHospital } from '@/lib/services/openHospital';
import { agree, readDoctor as readPlan, saveDoctor } from '@/tests/integration/admin/adminHelpers';
import { callRoute } from '@/tests/integration/callRoute';
import { press, readDoctor, startFresh } from '@/tests/integration/doctor';
import {
  idOf,
  putInLine,
  query,
  readLastStop,
  readTicketStatus,
} from '@/tests/integration/hospital';
import { moveClockTo, patientCookie, staffCookie } from '@/tests/integration/signIn';
import { setUpTestDatabase } from '@/tests/integration/testDatabase';

/*
 * It is 1:40 in Eye. Hari has paid and waits for Dr. Lama, the only eye doctor, who goes home.
 * Hari may wait in case a doctor comes, but he must also be offered another day.
 */
setUpTestDatabase('last_doctor_leaves');

const TODAY = '2026-12-22';
const LAMA = '1008';
let lama;
let phone;
let ticketId;

beforeEach(async () => {
  await startFresh();
  await query(`UPDATE settings SET value = $1 WHERE key = 'last_opened_on'`, [TODAY]);
  await query(`UPDATE appointments SET status = 'cancelled'`);
  await query(`UPDATE payments SET covers_until = '2026-12-01'`);
  comeAt('13:40');
  lama = await staffCookie(LAMA);
  phone = await patientCookie('9800000002');
  ({ ticketId } = await putInLine({
    patient: 'Hari Shrestha',
    department: 'Eye',
    at: 'Dr. Lama',
    canMove: true,
  }));
});

function comeAt(clock) {
  moveClockTo((timeInNepal(TODAY, clock) - timeInNepal(TODAY, '10:41')) / 60_000);
}

const readPhone = async () =>
  (await callRoute(readTicket, { cookie: phone, params: { id: ticketId } })).body;
const readList = async () =>
  (await callRoute(listChoices, { cookie: await staffCookie('2001') })).body;
const choose = (cookie, startsAt) =>
  callRoute(anotherDay, { cookie, body: { startsAt }, params: { id: ticketId } });

async function assertAsked() {
  const { choice } = await readPhone();
  assert.deepEqual(
    [choice.departmentName, choice.doctorName, choice.isWaiting, choice.hasOtherDoctor],
    ['Eye', null, true, false],
  );
  assert.deepEqual(
    (await readList()).map((each) => [each.ticketId, each.nextFreeTime]),
    [[ticketId, choice.nextFreeTime]],
  );
  return choice.nextFreeTime;
}

test('the phone and reception offer another day, and choosing it leaves the line', async () => {
  assert.equal((await readDoctor(lama)).hasOtherDoctor, false);
  assert.equal((await readPhone()).choice, null);
  await press(leave, lama);
  const startsAt = await assertAsked();
  assert.equal((await readLastStop(ticketId)).status, 'waiting', 'they may keep waiting');

  assert.equal((await choose(await staffCookie('2001'), startsAt)).status, 200);
  assert.equal((await readLastStop(ticketId)).status, 'cancelled');
  assert.equal(await readTicketStatus(ticketId), 'cancelled');
  const booked = await query(`SELECT * FROM appointments WHERE status = 'booked'`);
  assert.deepEqual(
    booked.map((visit) => [visit.starts_at.toISOString(), visit.stays_free]),
    [[startsAt, true]],
  );
  assert.deepEqual(await readList(), []);
});

test('two choices at the same moment book one visit', async () => {
  await press(leave, lama);
  const startsAt = await assertAsked();
  const reception = await staffCookie('2001');
  const answers = await Promise.all([choose(phone, startsAt), choose(reception, startsAt)]);
  assert.deepEqual(answers.map(({ status }) => status).sort(), [200, 409]);
  assert.equal((await query(`SELECT 1 FROM appointments WHERE status = 'booked'`)).length, 1);
});

test('a doctor who comes back before the choice calls them, and it is too late to choose', async () => {
  await press(leave, lama);
  const startsAt = await assertAsked();
  await press(back, lama);
  assert.equal((await readPhone()).choice, null);
  assert.deepEqual(await readList(), []);
  assert.equal((await choose(phone, startsAt)).status, 409);
  assert.deepEqual((await press(callNext, lama)).body, { hasCalled: true });
  assert.equal((await readLastStop(ticketId)).status, 'called');
});

test('a doctor who comes back and never calls: they are asked when the hours end', async () => {
  await press(leave, lama);
  await press(back, lama);
  comeAt('13:59');
  assert.equal((await readPhone()).choice, null);
  comeAt('14:01');
  await assertAsked();
});

test('the next morning nobody is asked any more', async () => {
  await press(leave, lama);
  moveClockTo(24 * 60);
  await openHospital();
  assert.deepEqual(await readList(), []);
  assert.equal((await readPhone()).choice, null);
  assert.equal((await readLastStop(ticketId)).status, 'cancelled');
});

test('leave from the admin, and a working day that is taken away, ask the same', async () => {
  const admin = await staffCookie('9001');
  const params = { id: String(await idOf('stations', 'Dr. Lama')) };
  const body = { fromDate: TODAY, toDate: TODAY };
  const { question } = await agree((more) =>
    callRoute(addLeave, { cookie: admin, params, body: { ...body, ...more } }),
  );
  assert.match(question, /No other doctor is at work, so they are asked to come on another day\./);
  await assertAsked();

  await query('DELETE FROM leaves WHERE from_date = $1', [TODAY]);
  assert.equal((await readPhone()).choice, null);
  const { days } = await readPlan(admin, 'Dr. Lama');
  const others = days.filter(({ weekday }) => weekday !== 2);
  await agree((more) => saveDoctor(admin, 'Dr. Lama', { days: others, ...more }));
  await assertAsked();
  await agree((more) => saveDoctor(admin, 'Dr. Lama', { days, ...more }));
});

// The last one, because the doctor is gone for good.
test('when the only doctor has left the hospital, no day is offered, but they are asked', async () => {
  const admin = await staffCookie('9001');
  const params = { id: String(await idOf('stations', 'Dr. Lama')) };
  await agree((more) => callRoute(letDoctorGo, { cookie: admin, params, body: more }));
  assert.equal(await assertAsked(), null);
});
