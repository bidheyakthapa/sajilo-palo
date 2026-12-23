import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { POST as moveRoute } from '@/app/api/appointments/[id]/move/route';
import { GET as readRoute } from '@/app/api/appointments/[id]/route';
import { GET as timesRoute } from '@/app/api/appointments/[id]/times/route';
import { addFollowUp } from '@/db/seed/appointments';
import { insertRow } from '@/db/seed/rows';
import { getPool } from '@/lib/db/pool';
import { callRoute } from '@/tests/integration/callRoute';
import { book, idOf, query } from '@/tests/integration/hospital';
import { moveClockTo, patientCookie } from '@/tests/integration/signIn';
import { setUpTestDatabase } from '@/tests/integration/testDatabase';

// Hari saw Dr. Sharma on Sunday 20 December and paid, so he is covered until 27 December.
// His follow-up is on Tuesday 29 December at 11:00. Dr. Sharma works Sunday, Tuesday, Thursday.
setUpTestDatabase('moving_visit');
const HARI = '9800000002';
const at = (date, clock) => new Date(`${date}T${clock}:00+05:45`);
const TUESDAY = at('2026-12-29', '11:00');
let id;

beforeEach(async () => {
  moveClockTo(0); // Tuesday 22 December, 10:41
  await query('DELETE FROM leaves');
  await query('DELETE FROM appointments');
  const followUp = { patient: 'Hari Shrestha', doctor: 'Dr. Sharma', startsAt: TUESDAY };
  id = (await addFollowUp(getPool(), '2026-12-22', followUp)).id;
});

async function call(route, { phone = HARI, ...rest } = {}) {
  return callRoute(route, { cookie: await patientCookie(phone), params: { id }, ...rest });
}

const read = async () => (await call(readRoute)).body;
const readTimes = async (search = '') => (await call(timesRoute, { search })).body;
const move = (startsAt, more) => call(moveRoute, { body: { startsAt, ...more } });
const errorOf = ({ status, body }) => [status, body.error?.message];

async function addLeave(doctor, fromDate, toDate) {
  const leave = { station_id: await idOf('stations', doctor), from_date: fromDate, to_date: toDate };
  await insertRow(getPool(), 'leaves', leave);
}

test('the page shows the doctor, the room, their week, and the fee', async () => {
  const visit = await read();
  assert.deepEqual([visit.doctorName, visit.roomName], ['Dr. Sharma', 'Room 2']);
  assert.deepEqual(visit.doctorWeek, { weekdays: [0, 2, 4], hours: '10:00 to 2:00' });
  assert.equal(visit.feeNote, 'Rs 500, after your 7 free days');
});

test('only times with the same doctor are listed, free until the ticket runs out', async () => {
  const { doctorName, doctors, days } = await readTimes();
  assert.deepEqual([doctorName, doctors.length], ['Dr. Sharma', 1]);
  assert.deepEqual(days.slice(0, 4).map(({ date, fee }) => [date, fee]), [
    ['2026-12-22', 0],
    ['2026-12-24', 0],
    ['2026-12-27', 0],
    ['2026-12-29', 500],
  ]);
});

test('a follow-up moves to another free time, and the old time becomes free', async () => {
  const sunday = at('2026-12-27', '11:15');
  assert.equal((await move(sunday)).status, 200);
  const visit = await read();
  assert.deepEqual([visit.startsAt, visit.feeNote], [sunday.toISOString(), 'Free with your last ticket']);

  const { days } = await readTimes();
  const tuesday = days.find(({ date }) => date === '2026-12-29');
  assert.ok(tuesday.times.includes(TUESDAY.toISOString()));
});

test('a time that someone else has is refused, and nothing changes', async () => {
  await book({ patient: 'Gita Basnet', doctor: 'Dr. Sharma', startsAt: at('2026-12-27', '11:15') });
  const answer = await move(at('2026-12-27', '11:15'));
  assert.deepEqual(errorOf(answer), [409, 'That time was just taken. Please pick another.']);
  assert.equal((await read()).startsAt, TUESDAY.toISOString());
});

test('two patients who move to one time together: only one gets it', async () => {
  const gita = await addFollowUp(getPool(), '2026-12-22', {
    patient: 'Gita Basnet',
    doctor: 'Dr. Sharma',
    startsAt: at('2026-12-29', '11:15'),
  });
  const body = { startsAt: at('2026-12-24', '10:00') };
  const [hariCookie, gitaCookie] = [await patientCookie(HARI), await patientCookie('9800000003')];
  const answers = await Promise.all([
    callRoute(moveRoute, { cookie: hariCookie, params: { id }, body }),
    callRoute(moveRoute, { cookie: gitaCookie, params: { id: gita.id }, body }),
  ]);
  assert.deepEqual(answers.map(({ status }) => status).sort(), [200, 409]);
});

test('on a full day, a patient can still move within the day', async () => {
  await query(`UPDATE departments SET daily_limit = 1 WHERE name = 'Medicine'`);
  assert.equal((await move(at('2026-12-29', '12:00'))).status, 200);
  await query(`UPDATE departments SET daily_limit = 24 WHERE name = 'Medicine'`);
});

test('another doctor may be chosen only when the own doctor is away', async () => {
  const doctorId = await idOf('stations', 'Dr. Thapa');
  const wednesday = at('2026-12-30', '10:00');
  const message = 'You can choose another doctor only when your own doctor is away.';
  assert.deepEqual(errorOf(await move(wednesday, { doctorId })), [409, message]);

  await addLeave('Dr. Sharma', '2026-12-29', '2026-12-29');
  assert.equal((await read()).isDoctorAway, true);
  const { awayDoctorName, doctors, days } = await readTimes();
  assert.equal(awayDoctorName, 'Dr. Sharma');
  assert.deepEqual(
    doctors.map(({ name }) => name),
    ['Dr. Sharma', 'Dr. Karki', 'Dr. Thapa', 'Dr. Rana'],
  );
  assert.ok(!days.some(({ date }) => date === '2026-12-29'));

  assert.equal((await readTimes(`doctorId=${doctorId}`)).doctorName, 'Dr. Thapa');
  assert.equal((await move(wednesday, { doctorId })).status, 200);
  const visit = await read();
  assert.deepEqual([visit.doctorName, visit.isDoctorAway], ['Dr. Thapa', false]);
});

test('a doctor of another department can never be chosen', async () => {
  await addLeave('Dr. Sharma', '2026-12-29', '2026-12-29');
  const doctorId = await idOf('stations', 'Dr. Joshi');
  assert.equal((await move(at('2026-12-30', '10:00'), { doctorId })).status, 409);
});

test('when the doctor has left, there are only other doctors', async () => {
  const stationId = await idOf('stations', 'Dr. Sharma');
  const schedule = await query('SELECT * FROM schedules WHERE station_id = $1', [stationId]);
  await query('DELETE FROM schedules WHERE station_id = $1', [stationId]);

  const { isDoctorAway, doctorWeek } = await read();
  assert.deepEqual([isDoctorAway, doctorWeek], [true, null]);
  const { days, doctors } = await readTimes();
  assert.deepEqual([days, doctors.length], [[], 4]);
  for (const day of schedule) await insertRow(getPool(), 'schedules', day);
});

test('nobody can see or move an appointment of another account', async () => {
  const phone = '9800000001';
  const body = { startsAt: at('2026-12-27', '11:15') };
  const answers = [
    await call(readRoute, { phone }),
    await call(timesRoute, { phone }),
    await call(moveRoute, { phone, body }),
  ];
  for (const answer of answers) {
    assert.deepEqual(errorOf(answer), [404, 'We could not find this visit.']);
  }
  assert.equal((await read()).startsAt, TUESDAY.toISOString());
});

test('someone who has come already can no longer move the visit', async () => {
  await query(`UPDATE appointments SET status = 'arrived' WHERE id = $1`, [id]);
  const answer = await move(at('2026-12-27', '11:15'));
  assert.deepEqual(errorOf(answer), [409, 'This visit can no longer be changed.']);
});

test('a patient never gets two appointments in a department on one day', async () => {
  await book({ patient: 'Hari Shrestha', doctor: 'Dr. Karki', startsAt: at('2026-12-27', '10:00') });
  const message = 'Hari already has a time in Medicine, on Sun 27 Dec at 10:00.';
  assert.deepEqual(errorOf(await move(at('2026-12-27', '11:15'))), [409, message]);
});
