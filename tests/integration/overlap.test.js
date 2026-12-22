import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { POST as moveRoute } from '@/app/api/appointments/[id]/move/route';
import { GET as moveTimesRoute } from '@/app/api/appointments/[id]/times/route';
import { POST as bookRoute } from '@/app/api/appointments/route';
import { GET as timesRoute } from '@/app/api/appointments/times/route';
import { callRoute } from '@/tests/integration/callRoute';
import { book, idOf, putInLine, query, sendEveryoneHome } from '@/tests/integration/hospital';
import { moveClockTo, patientCookie } from '@/tests/integration/signIn';
import { setUpTestDatabase } from '@/tests/integration/testDatabase';

// Sita is booked in Dental on Wednesday 23 December at 10:45. A visit takes 15 minutes.
setUpTestDatabase('overlap');
const SITA = '9800000001';
const WEDNESDAY = '2026-12-23';
const IN_THE_WAY = 'Sita already has a time in Dental, on Wed 23 Dec at 10:45.';
const at = (clock) => new Date(`${WEDNESDAY}T${clock}:00+05:45`);
let cookie;
let dentalId;

beforeEach(async () => {
  moveClockTo(0); // Tuesday 22 December, 10:41
  await query('DELETE FROM appointments');
  dentalId = (await book({ patient: 'Sita Rai', doctor: 'Dr. Joshi', startsAt: at('10:45') })).id;
  cookie = await patientCookie(SITA);
});

async function bookMedicine(patient, startsAt) {
  const body = {
    patientId: await idOf('patients', patient),
    departmentId: await idOf('departments', 'Medicine'),
    startsAt,
  };
  return callRoute(bookRoute, { cookie, body });
}

const move = (id, startsAt) =>
  callRoute(moveRoute, { cookie, params: { id }, body: { startsAt } });
const errorOf = ({ status, body }) => [status, body.error?.message];

async function readWednesday(patient) {
  const patientId = await idOf('patients', patient);
  const search = `patientId=${patientId}&departmentId=${await idOf('departments', 'Medicine')}`;
  return (await callRoute(timesRoute, { cookie, search })).body.days[0];
}

test('nobody can book two visits at one time, and the message says which is in the way', async () => {
  assert.deepEqual(errorOf(await bookMedicine('Sita Rai', at('10:45'))), [409, IN_THE_WAY]);
  assert.equal((await query('SELECT id FROM appointments')).length, 1);
});

test('someone else in the family can have the same time', async () => {
  assert.equal((await bookMedicine('Mohan Rai', at('10:45'))).status, 200);
});

test('a visit may begin when the other one ends', async () => {
  assert.equal((await bookMedicine('Sita Rai', at('11:00'))).status, 200);
});

test('visits that only partly overlap are refused too', async () => {
  await query('UPDATE appointments SET starts_at = $1', [at('10:50')]);
  assert.equal((await bookMedicine('Sita Rai', at('10:45'))).status, 409);
  assert.equal((await bookMedicine('Sita Rai', at('11:00'))).status, 409);
  assert.equal((await bookMedicine('Sita Rai', at('11:15'))).status, 200);
});

test('the page hears before the choice which times are in the way', async () => {
  const { times, clashes } = await readWednesday('Sita Rai');
  assert.deepEqual(clashes, { [at('10:45').toISOString()]: IN_THE_WAY });
  assert.ok(times.includes(at('10:45').toISOString()));
  assert.deepEqual((await readWednesday('Mohan Rai')).clashes, {});
});

test('a cancelled visit is not in the way', async () => {
  await query(`UPDATE appointments SET status = 'cancelled'`);
  assert.equal((await bookMedicine('Sita Rai', at('10:45'))).status, 200);
});

test('a visit cannot move onto another one, but its own time is not in the way', async () => {
  const { body } = await bookMedicine('Sita Rai', at('12:00'));
  assert.deepEqual(errorOf(await move(body.id, at('10:45'))), [409, IN_THE_WAY]);
  assert.equal((await move(body.id, at('12:00'))).status, 200);

  const { days } = (await callRoute(moveTimesRoute, { cookie, params: { id: body.id } })).body;
  assert.deepEqual(Object.keys(days[0].clashes), [at('10:45').toISOString()]);
});

test('two changes at the same moment in two departments cannot end at one time', async () => {
  const answers = await Promise.all([
    move(dentalId, at('12:00')),
    bookMedicine('Sita Rai', at('12:00')),
  ]);
  assert.deepEqual(answers.map(({ status }) => status).sort(), [200, 409]);
});

test('a follow-up cannot move to today while the patient has a number there', async () => {
  const startsAt = at('12:00');
  const { id } = await book({ patient: 'Sita Rai', doctor: 'Dr. Thapa', startsAt, kind: 'follow_up' });
  const today = new Date('2026-12-22T12:00:00+05:45');
  await putInLine({ patient: 'Sita Rai', at: 'Dr. Sharma' });

  const message = 'Sita already has number M1 in Medicine.';
  assert.deepEqual(errorOf(await move(id, today)), [409, message]);
  const { days } = (await callRoute(moveTimesRoute, { cookie, params: { id } })).body;
  assert.equal(days[0].clashes[today.toISOString()], message);
  assert.deepEqual(Object.keys(days[2].clashes), []);
  await sendEveryoneHome();
  assert.equal((await move(id, today)).status, 200);
});

test('nobody can ask for the times of a person of another account', async () => {
  const patientId = await idOf('patients', 'Hari Shrestha');
  const search = `patientId=${patientId}&departmentId=${await idOf('departments', 'Medicine')}`;
  assert.equal((await callRoute(timesRoute, { cookie, search })).status, 404);
});
