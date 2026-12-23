import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { POST as settle } from '@/app/api/payment/route';
import { GET as listChoices } from '@/app/api/reception/choices/route';
import { POST as callNext } from '@/app/api/station/call-next/route';
import { GET as readCounter } from '@/app/api/station/counter/route';
import { POST as leave } from '@/app/api/station/leave/route';
import { POST as anotherDay } from '@/app/api/ticket/[id]/another-day/route';
import { POST as otherDoctor } from '@/app/api/ticket/[id]/other-doctor/route';
import { timeInNepal } from '@/db/seed/dates';
import { addPayment } from '@/db/seed/tickets';
import { getPool } from '@/lib/db/pool';
import { callRoute } from '@/tests/integration/callRoute';
import { KARKI, press, SHARMA, startFresh, THAPA } from '@/tests/integration/doctor';
import { missTwice, putBack, readPlace } from '@/tests/integration/headStartStory';
import { book, putInLine, query, readLastStop } from '@/tests/integration/hospital';
import { moveClockTo, staffCookie } from '@/tests/integration/signIn';
import { setUpTestDatabase } from '@/tests/integration/testDatabase';

/*
 * The payment window says before it takes the money that nobody can see the patient today. In
 * Medicine, Dr. Karki, Dr. Sharma and Dr. Thapa work today. Dr. Lama is the only eye doctor.
 */
setUpTestDatabase('no_doctor_left');

const WINDOW_1 = '3001';
const nobodyLeft = (code, department = 'Medicine') =>
  `No doctor is left in ${department} today. If ${code} pays now, they choose another day, and that visit is free.`;
const sharmaGone = (code) =>
  `Dr. Sharma has gone home. If ${code} pays now, they choose another doctor today or another day, and pay nothing more.`;

beforeEach(async () => {
  moveClockTo(0);
  await startFresh();
  await query('UPDATE tickets SET appointment_id = NULL');
  await query('DELETE FROM appointments');
  await query('DELETE FROM payments');
});

const read = async () =>
  (await callRoute(readCounter, { cookie: await staffCookie(WINDOW_1) })).body.current;

async function assertSays(sentence) {
  const { code, work, noDoctorLeft } = await read();
  assert.deepEqual([noDoctorLeft, work.then], [sentence(code), 'Then to reception']);
}

async function goHome(...staffNumbers) {
  for (const staffNo of staffNumbers) {
    assert.equal((await press(leave, await staffCookie(staffNo))).status, 200);
  }
}

/** Hari is called to Window 1. */
async function callHari({ fee = 'due', ...ticket } = {}) {
  const patient = { patient: 'Hari Shrestha', at: 'Window 1', fee };
  const { ticketId } = await putInLine({ ...patient, ticket });
  await press(callNext, await staffCookie(WINDOW_1));
  return ticketId;
}

async function callFollowUp() {
  const startsAt = timeInNepal('2026-12-22', '11:00');
  const visit = { patient: 'Hari Shrestha', doctor: 'Dr. Sharma', startsAt, kind: 'follow_up' };
  const { id } = await book(visit);
  await query(`UPDATE appointments SET status = 'arrived' WHERE id = $1`, [id]);
  return callHari({ kind: 'follow_up', appointment_id: id });
}

/** Presses Paid, and returns where the clerk should send Hari. */
async function pay() {
  const { stopId } = await read();
  const { body } = await press(settle, await staffCookie(WINDOW_1), { stopId, status: 'paid' });
  return body.goTo;
}

const atReception = async (route, id, body) =>
  callRoute(route, { cookie: await staffCookie('2001'), params: { id }, body });

test('nothing is said while a doctor is here', async () => {
  await goHome(SHARMA, THAPA);
  await callHari();
  const { work, noDoctorLeft } = await read();
  assert.deepEqual([work.amount, work.then, noDoctorLeft], [500, 'Then to the doctor', null]);
  assert.match(await pay(), /Dr\. Karki/);
});

test('the last doctor has gone: it is said before paying, and it is true', async () => {
  await goHome(KARKI, SHARMA, THAPA);
  const ticketId = await callHari();
  await assertSays(nobodyLeft);

  assert.equal(await pay(), 'reception');
  const [{ nextFreeTime: startsAt }] = (await atReception(listChoices)).body;
  assert.equal((await atReception(anotherDay, ticketId, { startsAt })).status, 200);
  const [visit] = await query(`SELECT stays_free FROM appointments WHERE status = 'booked'`);
  assert.equal(visit.stays_free, true);
});

test('the last doctor leaves while the patient stands at the window', async () => {
  await goHome(SHARMA, THAPA);
  await callHari();
  assert.equal((await read()).noDoctorLeft, null);
  await goHome(KARKI);
  await assertSays(nobodyLeft);
});

test('after their hours, a doctor counts as here only while they have patients', async () => {
  await callHari();
  moveClockTo(7 * 60);
  await assertSays(nobodyLeft);
  await putInLine({ patient: 'Gita Basnet', at: 'Dr. Karki' });
  assert.equal((await read()).noDoctorLeft, null);
});

test('nothing is said for a test or medicine, which need no doctor', async () => {
  await goHome(KARKI, SHARMA, THAPA);
  const ticketId = await callHari({ fee: undefined });
  for (const reason of ['lab', 'pharmacy']) {
    await query('DELETE FROM payments');
    await addPayment(getPool(), { ticketId, reason, status: 'due' });
    const { work, noDoctorLeft } = await read();
    assert.deepEqual([work.amount, noDoctorLeft], [null, null]);
  }
});

test('a follow-up hears it when their own doctor has gone, and pays nothing more', async () => {
  const ticketId = await callFollowUp();
  assert.equal((await read()).noDoctorLeft, null);
  await goHome(SHARMA);
  await assertSays(sharmaGone);

  assert.equal(await pay(), 'reception');
  assert.equal((await atReception(otherDoctor, ticketId, {})).status, 200);
  assert.equal((await readLastStop(ticketId)).status, 'waiting');
  assert.deepEqual(await query(`SELECT id FROM payments WHERE status = 'due'`), []);
});

test('a follow-up who was put back at the window hears the same, and it is still true', async () => {
  const ticketId = await callFollowUp();
  await missTwice(ticketId);
  moveClockTo(5);
  await putBack(ticketId);
  await press(callNext, await staffCookie(WINDOW_1));
  await goHome(SHARMA);
  await assertSays(sharmaGone);

  assert.equal(await pay(), 'reception');
  assert.equal((await atReception(otherDoctor, ticketId, {})).status, 200);
  assert.deepEqual(await readPlace(ticketId), ['10:46', false]);
});

test('a follow-up with every doctor gone can only come on another day', async () => {
  await callFollowUp();
  await goHome(KARKI, SHARMA, THAPA);
  await assertSays(nobodyLeft);
});

test('a follow-up who may see any doctor, and a booking, hear nothing while one is here', async () => {
  const ticketId = await callFollowUp();
  await goHome(SHARMA);
  await query(`UPDATE tickets SET kind = 'booking' WHERE id = $1`, [ticketId]);
  assert.equal((await read()).noDoctorLeft, null);
});

test('someone sent to a second clinic: only the doctors there count', async () => {
  const ticketId = await callFollowUp();
  const [eye] = await query(`SELECT * FROM departments WHERE name = 'Eye'`);
  await query('DELETE FROM payments');
  await addPayment(getPool(), { ticketId, reason: 'ticket', status: 'due', clinic: eye });
  await goHome(SHARMA);
  assert.equal((await read()).noDoctorLeft, null);
  await query(`UPDATE stations SET status = 'closed' WHERE name = 'Dr. Lama'`);
  await assertSays((code) => nobodyLeft(code, 'Eye'));
});
