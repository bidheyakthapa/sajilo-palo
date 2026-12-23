import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { POST as cancelRoute } from '@/app/api/appointments/[id]/cancel/route';
import { POST as moveRoute } from '@/app/api/appointments/[id]/move/route';
import { GET as readRoute } from '@/app/api/appointments/[id]/route';
import { GET as timesRoute } from '@/app/api/appointments/[id]/times/route';
import { POST as undoRoute } from '@/app/api/reception/tickets/[id]/undo/route';
import { addFollowUp } from '@/db/seed/appointments';
import { insertRow } from '@/db/seed/rows';
import { getPool } from '@/lib/db/pool';
import { callRoute } from '@/tests/integration/callRoute';
import { idOf, query, scannedCookie, sendEveryoneHome, takeNumber } from '@/tests/integration/hospital';
import { moveClockTo, patientCookie, staffCookie } from '@/tests/integration/signIn';
import { setUpTestDatabase } from '@/tests/integration/testDatabase';

// Hari paid Dr. Sharma on Sunday 20 December, so he is covered until 27 December.
setUpTestDatabase('stays_free');
const HARI = '9800000002';
const TODAY = '2026-12-22';
const DAY = 24 * 60;
const at = (date, clock) => new Date(`${date}T${clock}:00+05:45`);
let id;

beforeEach(async () => {
  moveClockTo(0); // Tuesday 22 December, 10:41
  await query('DELETE FROM leaves');
  await sendEveryoneHome();
  await query('UPDATE tickets SET appointment_id = NULL');
  await query('DELETE FROM appointments');
  await query('DELETE FROM payments');
  await query(`UPDATE stations SET status = 'open' WHERE name = 'Dr. Sharma'`);
  await query(`UPDATE settings SET value = $1 WHERE key = 'last_opened_on'`, [TODAY]);
});

async function addVisit(startsAt) {
  const followUp = { patient: 'Hari Shrestha', doctor: 'Dr. Sharma', startsAt };
  id = (await addFollowUp(getPool(), TODAY, followUp)).id;
}

async function addLeave(from, to) {
  const leave = { station_id: await idOf('stations', 'Dr. Sharma'), from_date: from, to_date: to };
  await insertRow(getPool(), 'leaves', leave);
}

const call = async (route, more) =>
  callRoute(route, { cookie: await patientCookie(HARI), params: { id }, ...more });
const move = (startsAt, more) => call(moveRoute, { body: { startsAt, ...more } });
const readFeeNote = async () => (await call(readRoute)).body.feeNote;
const readFees = async () =>
  new Set((await call(timesRoute)).body.days.map(({ fee }) => fee));

/** Checks Hari in with his phone at 10:50, some days after today. */
async function comeOnDay(days) {
  moveClockTo(days * DAY + 9);
  return (await takeNumber(await scannedCookie(HARI), 'Hari Shrestha', 'Medicine')).body;
}

test('a free visit stays free when the doctor is away, also at check-in', async () => {
  await addVisit(at('2026-12-27', '11:00'));
  await addLeave('2026-12-27', '2026-12-30');
  assert.deepEqual(await readFees(), new Set([0]));
  assert.equal((await move(at('2026-12-31', '11:00'))).status, 200);
  assert.equal(await readFeeNote(), 'Free with your last ticket');

  const number = await comeOnDay(9); // Thursday 31 December
  assert.deepEqual([number.mustPay, number.goTo], [false, 'Room 2, Dr. Sharma']);
});

test('it stays free with another doctor too', async () => {
  await addVisit(at('2026-12-27', '11:00'));
  await addLeave('2026-12-27', '2027-01-20');
  const doctorId = await idOf('stations', 'Dr. Thapa');
  assert.equal((await move(at('2027-01-04', '10:00'), { doctorId })).status, 200);
  assert.equal(await readFeeNote(), 'Free with your last ticket');
});

test('the same when the doctor goes home in the middle of the day', async () => {
  await addVisit(at(TODAY, '12:00'));
  assert.deepEqual(await readFees(), new Set([0, 500]));
  await query(`UPDATE stations SET status = 'closed' WHERE name = 'Dr. Sharma'`);
  assert.deepEqual(await readFees(), new Set([0]));
  assert.equal((await move(at('2026-12-31', '11:00'))).status, 200);
  assert.equal(await readFeeNote(), 'Free with your last ticket');
});

test('a patient who moves by choice pays after the free days', async () => {
  await addVisit(at('2026-12-27', '11:00'));
  assert.equal((await move(at('2026-12-31', '11:00'))).status, 200);
  assert.equal(await readFeeNote(), 'Rs 500, after your 7 free days');
  assert.equal((await comeOnDay(9)).mustPay, true);
});

test('a visit that was not free does not become free', async () => {
  await addVisit(at('2026-12-29', '11:00'));
  await addLeave('2026-12-29', '2026-12-29');
  assert.equal((await move(at('2026-12-31', '11:00'))).status, 200);
  assert.equal(await readFeeNote(), 'Rs 500, after your 7 free days');
});

test('the promise stays when the patient moves the visit again, or a check-in is undone', async () => {
  await addVisit(at('2026-12-27', '11:00'));
  await addLeave('2026-12-27', '2026-12-27');
  await move(at('2026-12-31', '11:00'));
  await query('DELETE FROM leaves');
  assert.equal((await move(at('2027-01-05', '11:00'))).status, 200);
  assert.equal(await readFeeNote(), 'Free with your last ticket');

  const first = await comeOnDay(14); // Tuesday 5 January
  const undo = { cookie: await staffCookie('2001'), params: { id: first.ticketId }, body: {} };
  assert.equal((await callRoute(undoRoute, undo)).status, 200);
  assert.equal((await comeOnDay(14)).mustPay, false);
});

/** Hari has two follow-ups: A was free and moves because Dr. Sharma is away. B costs the fee. */
async function moveOneOfTwo() {
  await addVisit(at('2026-12-27', '11:00'));
  const visitA = id;
  const followUp = { patient: 'Hari Shrestha', doctor: 'Dr. Thapa' };
  const startsAt = at('2027-01-06', '11:00');
  const visitB = (await addFollowUp(getPool(), TODAY, { ...followUp, startsAt })).id;
  await addLeave('2026-12-27', '2026-12-27');
  assert.equal((await move(at('2027-01-12', '11:00'))).status, 200);
  return { visitA, visitB };
}

async function readFeeNoteOf(visitId) {
  id = visitId;
  return readFeeNote();
}

test('a visit that stays free does not make another one free', async () => {
  const { visitA, visitB } = await moveOneOfTwo();
  assert.equal(await readFeeNoteOf(visitA), 'Free with your last ticket');
  assert.equal(await readFeeNoteOf(visitB), 'Rs 500, after your 7 free days');

  assert.equal((await comeOnDay(15)).mustPay, true); // Wednesday 6 January, visit B
  assert.equal((await comeOnDay(21)).mustPay, false); // Tuesday 12 January, visit A
});

test('the other visit also costs the fee after the free one is cancelled', async () => {
  const { visitA, visitB } = await moveOneOfTwo();
  id = visitA;
  assert.equal((await call(cancelRoute, { body: {} })).status, 200);
  assert.equal(await readFeeNoteOf(visitB), 'Rs 500, after your 7 free days');
  assert.equal((await comeOnDay(15)).mustPay, true);
});
