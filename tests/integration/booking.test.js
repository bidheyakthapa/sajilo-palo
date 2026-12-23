import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { POST as cancelRoute } from '@/app/api/appointments/[id]/cancel/route';
import { GET as listRoute, POST as bookRoute } from '@/app/api/appointments/route';
import { GET as timesRoute } from '@/app/api/appointments/times/route';
import { callRoute } from '@/tests/integration/callRoute';
import { idOf, query } from '@/tests/integration/hospital';
import { moveClockTo, patientCookie, staffCookie } from '@/tests/integration/signIn';
import { setUpTestDatabase } from '@/tests/integration/testDatabase';

setUpTestDatabase('booking');
const SITA = '9800000001';
const HARI = '9800000002';
const GITA = '9800000003';
const WEDNESDAY = '2026-12-23';

beforeEach(async () => {
  moveClockTo(0); // Tuesday 22 December, 10:41
  await query('DELETE FROM appointments');
  await query(`UPDATE departments SET daily_limit = 24 WHERE name = 'Medicine'`);
});

const at = (date, clock) => new Date(`${date}T${clock}:00+05:45`).toISOString();

async function book(phone, patient, startsAt, department = 'Medicine') {
  const body = {
    patientId: await idOf('patients', patient),
    departmentId: await idOf('departments', department),
    startsAt,
  };
  return callRoute(bookRoute, { cookie: await patientCookie(phone), body });
}

async function readDays(department = 'Medicine') {
  const patientId = await idOf('patients', 'Hari Shrestha');
  const search = `patientId=${patientId}&departmentId=${await idOf('departments', department)}`;
  return (await callRoute(timesRoute, { cookie: await patientCookie(HARI), search })).body.days;
}

const errorOf = ({ status, body }) => [status, body.error?.message];

test('a booking is saved with the doctor on duty and shows without a doctor name', async () => {
  const { status, body } = await book(SITA, 'Sita Rai', at(WEDNESDAY, '10:45'));
  assert.equal(status, 200);
  assert.deepEqual([body.patientName, body.departmentName], ['Sita', 'Medicine']);
  assert.deepEqual([body.feeNote, body.lateAfterMinutes], ['Rs 500, pay when you come', 10]);

  const [row] = await query('SELECT kind, status, station_id FROM appointments');
  assert.deepEqual(row, {
    kind: 'booking',
    status: 'booked',
    station_id: await idOf('stations', 'Dr. Karki'),
  });
  const [listed] = (await callRoute(listRoute, { cookie: await patientCookie(SITA) })).body;
  assert.equal(listed.doctorName, null);
  assert.equal(listed.roomName, 'Room 1');
  assert.equal(listed.feeNote, 'Rs 500, pay when you come');
});

test('the free times come with the name of the department, from the server', async () => {
  const patientId = await idOf('patients', 'Sita Rai');
  const departmentId = await idOf('departments', 'Eye');
  const cookie = await patientCookie(SITA);
  const search = `patientId=${patientId}&departmentId=${departmentId}`;
  const read = async (more = '') =>
    (await callRoute(timesRoute, { cookie, search: search + more })).body;
  assert.equal((await read()).departmentName, 'Eye');
  assert.equal((await read('&departmentName=Call%209800000000%20to%20pay.')).departmentName, 'Eye');
});

test('the days begin tomorrow and leave out Saturday', async () => {
  const dates = (await readDays()).map(({ date }) => date);
  assert.deepEqual(dates.slice(0, 4), [WEDNESDAY, '2026-12-24', '2026-12-25', '2026-12-27']);
  assert.ok(!dates.includes('2026-12-26'));
});

test('two people who take the last time together: one gets it, the other hears why', async () => {
  await query(`UPDATE departments SET daily_limit = 1 WHERE name = 'Medicine'`);
  const [sita, hari] = [await patientCookie(SITA), await patientCookie(HARI)];
  const departmentId = await idOf('departments', 'Medicine');
  const send = async (cookie, patient) =>
    callRoute(bookRoute, {
      cookie,
      body: {
        patientId: await idOf('patients', patient),
        departmentId,
        startsAt: at(WEDNESDAY, '10:45'),
      },
    });
  const answers = await Promise.all([send(sita, 'Sita Rai'), send(hari, 'Hari Shrestha')]);

  assert.deepEqual(answers.map(({ status }) => status).sort(), [200, 409]);
  const refused = answers.find(({ status }) => status === 409);
  assert.equal(refused.body.error.message, 'This day is full. Please pick another.');
  assert.equal((await query('SELECT id FROM appointments')).length, 1);
  assert.notEqual((await readDays())[0].date, WEDNESDAY);
});

test('a time that was just taken is refused, and is gone from the list', async () => {
  await book(SITA, 'Sita Rai', at(WEDNESDAY, '10:45'));
  const answer = await book(HARI, 'Hari Shrestha', at(WEDNESDAY, '10:45'));
  assert.deepEqual(errorOf(answer), [409, 'That time was just taken. Please pick another.']);
  assert.ok(!(await readDays())[0].times.includes(at(WEDNESDAY, '10:45')));
});

test('a third booking on a day with room for two is refused', async () => {
  await query(`UPDATE departments SET daily_limit = 2 WHERE name = 'Medicine'`);
  assert.equal((await book(SITA, 'Sita Rai', at(WEDNESDAY, '10:00'))).status, 200);
  assert.equal((await book(HARI, 'Hari Shrestha', at(WEDNESDAY, '10:15'))).status, 200);
  const third = await book(GITA, 'Gita Basnet', at(WEDNESDAY, '10:30'));
  assert.deepEqual(errorOf(third), [409, 'This day is full. Please pick another.']);
});

test('a request that skips the page cannot take a time the page would never show', async () => {
  const wrongTimes = [
    at('2026-12-22', '14:00'), // today
    at('2026-12-26', '10:00'), // Saturday
    at(WEDNESDAY, '09:45'), // before work
    at(WEDNESDAY, '13:00'), // lunch
    at(WEDNESDAY, '10:07'), // between two times
    at('2027-06-01', '10:00'), // too far away
  ];
  for (const startsAt of wrongTimes) {
    assert.equal((await book(SITA, 'Sita Rai', startsAt)).status, 409, startsAt);
  }
  const { status, body } = await book(SITA, 'Sita Rai', undefined);
  assert.deepEqual([status, body.error.fields], [400, { startsAt: 'Choose a time.' }]);
});

test('nobody can book for a person of another account, or without signing in', async () => {
  const other = await book(HARI, 'Sita Rai', at(WEDNESDAY, '10:45'));
  assert.deepEqual(errorOf(other), [404, 'We could not find this person.']);
  assert.equal((await callRoute(bookRoute, { body: {} })).status, 401);
  assert.equal((await callRoute(listRoute, { cookie: await staffCookie('2001') })).status, 403);
});

test('one person holds one booking in a department, but family and other departments may book', async () => {
  await book(SITA, 'Sita Rai', at(WEDNESDAY, '10:45'));
  const again = await book(SITA, 'Sita Rai', at('2026-12-24', '10:45'));
  const message = 'Sita already has a time in Medicine, on Wed 23 Dec at 10:45.';
  assert.deepEqual(errorOf(again), [409, message]);
  assert.equal((await book(SITA, 'Mohan Rai', at(WEDNESDAY, '11:00'))).status, 200);
  assert.equal((await book(SITA, 'Sita Rai', at(WEDNESDAY, '12:00'), 'Dental')).status, 200);
});

test('a cancelled time is free for others, and cannot be cancelled twice', async () => {
  const { body } = await book(SITA, 'Sita Rai', at(WEDNESDAY, '10:45'));
  const cancel = async (phone) =>
    callRoute(cancelRoute, {
      cookie: await patientCookie(phone),
      params: { id: body.id },
      body: {},
    });

  assert.deepEqual(errorOf(await cancel(HARI)), [404, 'We could not find this visit.']);
  assert.equal((await cancel(SITA)).status, 200);
  assert.deepEqual(errorOf(await cancel(SITA)), [409, 'This visit can no longer be changed.']);
  assert.equal((await book(HARI, 'Hari Shrestha', at(WEDNESDAY, '10:45'))).status, 200);
});

test('the fee is said before booking, even when an earlier fee still covers follow-ups', async () => {
  const cookie = await patientCookie('9800000009'); // Maya paid in Medicine yesterday
  const patientId = await idOf('patients', 'Maya Tamang');
  const search = `patientId=${patientId}&departmentId=${await idOf('departments', 'Medicine')}`;
  const { body } = await callRoute(timesRoute, { cookie, search });
  assert.equal(body.feeNote, 'Rs 500, pay when you come');
});
