import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { POST as moveRoute } from '@/app/api/appointments/[id]/move/route';
import { GET as readRoute } from '@/app/api/appointments/[id]/route';
import { GET as timesRoute } from '@/app/api/appointments/[id]/times/route';
import { addFollowUp } from '@/db/seed/appointments';
import { insertRow } from '@/db/seed/rows';
import { getPool } from '@/lib/db/pool';
import { callRoute } from '@/tests/integration/callRoute';
import { idOf, query, scannedCookie, takeNumber } from '@/tests/integration/hospital';
import { moveClockTo, patientCookie } from '@/tests/integration/signIn';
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
  await query('UPDATE tickets SET appointment_id = NULL');
  await query('DELETE FROM appointments');
  await query('DELETE FROM payments');
  await query(`UPDATE stations SET status = 'open' WHERE name = 'Dr. Sharma'`);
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

test('a free visit stays free when the doctor is away, also at check-in', async () => {
  await addVisit(at('2026-12-27', '11:00'));
  await addLeave('2026-12-27', '2026-12-30');
  assert.deepEqual(await readFees(), new Set([0]));
  assert.equal((await move(at('2026-12-31', '11:00'))).status, 200);
  assert.equal(await readFeeNote(), 'Free with your last ticket');

  moveClockTo(9 * DAY + 9); // Thursday 31 December, 10:50
  const { body } = await takeNumber(await scannedCookie(HARI), 'Hari Shrestha', 'Medicine');
  assert.deepEqual([body.mustPay, body.goTo], [false, 'Room 2, Dr. Sharma']);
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
  const [{ covers_until: until }] = await query('SELECT covers_until FROM payments');
  assert.equal(until, '2026-12-27');
});

test('a visit that was not free does not become free', async () => {
  await addVisit(at('2026-12-29', '11:00'));
  await addLeave('2026-12-29', '2026-12-29');
  assert.equal((await move(at('2026-12-31', '11:00'))).status, 200);
  assert.equal(await readFeeNote(), 'Rs 500, after your 7 free days');
});

test('an earlier new day never makes the free days shorter', async () => {
  await addVisit(at('2026-12-27', '11:00'));
  await addLeave('2026-12-27', '2026-12-27');
  await move(at('2026-12-24', '11:00'));
  const [{ covers_until: until }] = await query('SELECT covers_until FROM payments');
  assert.equal(until, '2026-12-27');
});
