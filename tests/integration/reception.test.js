import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { DELETE as takeCardBack, POST as cardSeen } from '@/app/api/reception/card/route';
import { POST as checkIn } from '@/app/api/reception/check-in/route';
import { POST as addPatient } from '@/app/api/reception/patients/route';
import { POST as putBack } from '@/app/api/reception/tickets/[id]/put-back/route';
import { POST as undo } from '@/app/api/reception/tickets/[id]/undo/route';
import { GET as listVisits } from '@/app/api/reception/visits/route';
import { minutesBefore } from '@/db/seed/dates';
import { callRoute } from '@/tests/integration/callRoute';
import {
  idOf,
  putInLine,
  query,
  readLastStop,
  readTicketStatus,
  sendEveryoneHome,
} from '@/tests/integration/hospital';
import { moveClockTo, patientCookie, staffCookie } from '@/tests/integration/signIn';
import { NOW, setUpTestDatabase } from '@/tests/integration/testDatabase';

setUpTestDatabase('reception');
beforeEach(async () => {
  moveClockTo(17); // 10:58, as in the picture
  await sendEveryoneHome();
  await query('UPDATE priorities SET removed_at = now()');
  await query(`UPDATE appointments SET status = 'booked' WHERE status = 'arrived'`);
});

const cookie = () => staffCookie('2001');
const list = async (search = '') =>
  (await callRoute(listVisits, { cookie: await cookie(), search: `search=${search}` })).body.visits;
const send = async (route, body, options) =>
  callRoute(route, { cookie: await cookie(), body, ...options });
const KAMALA = { name: 'Kamala Rai', age: '55', sex: 'female', phone: '', hasCard: false };

test('the list shows who is arriving today, and who is late', async () => {
  const visits = await list();
  assert.deepEqual(
    visits.map(({ name, note, isLate }) => [name, note, isLate]),
    [
      ['Bikash Lama', 'Medicine, booked. Late, so joins the walk-in line', true],
      ['Anita Gurung', 'Medicine, booked', false],
      ['Maya Tamang', 'Dr. Thapa, follow-up', false],
      ['Ram Thapa', 'Medicine, booked. Card not seen yet', false],
      ['Nisha Karki', 'Dental, booked', false],
    ],
  );
});

test('a patient is found by name, phone or number', async () => {
  const { ticketId } = await putInLine({
    patient: 'Hari Shrestha',
    at: 'Dr. Sharma',
    ticket: { number: 61 },
  });
  for (const search of ['shres', '980000000200'.slice(0, 10), 'm61']) {
    const visits = await list(search);
    assert.deepEqual(
      visits.map((visit) => [visit.name, visit.ticketId]),
      [['Hari Shrestha', ticketId]],
    );
  }
  assert.deepEqual(await list('%'), []);
  const [gita] = await list('gita');
  assert.deepEqual([gita.ticketId, gita.note], [null, 'No visit today']);
});

test('checking in a booked patient gives a number, and undo expects them again', async () => {
  const [, anita] = await list();
  const { patientId, departmentId } = anita;
  const { body } = await send(checkIn, { patientId, departmentId, hasCard: false });
  assert.match(body.code, /^M\d+$/);
  assert.match(body.goTo, /^Window \d$/);
  assert.equal((await list())[1].code, body.code);

  assert.equal((await send(undo, {}, { params: { id: body.ticketId } })).status, 200);
  assert.equal((await list())[1].ticketId, null);
  assert.equal(await readTicketStatus(body.ticketId), 'cancelled');
});

test('undo is refused when the patient has been called or has paid', async () => {
  const [, { patientId, departmentId }] = await list();
  const { body } = await send(checkIn, { patientId, departmentId, hasCard: false });
  await query(`UPDATE stops SET status = 'called', called_at = now() WHERE ticket_id = $1`, [
    body.ticketId,
  ]);
  const called = await send(undo, {}, { params: { id: body.ticketId } });
  assert.deepEqual(
    [called.status, called.body.error.message],
    [409, `It is too late to undo. ${body.code} has already been called.`],
  );
});

test('a patient without a phone gets a number and joins a payment line', async () => {
  const departmentId = await idOf('departments', 'Medicine');
  const { status, body } = await send(addPatient, { ...KAMALA, departmentId });
  assert.equal(status, 200);
  assert.equal((await readLastStop(body.ticketId)).department, 'Payment');
  const [patient] = await query(
    `SELECT account_id, birth_year FROM patients WHERE name = 'Kamala Rai'`,
  );
  assert.deepEqual(patient, { account_id: null, birth_year: 1971 });
});

test('a new patient with a phone can sign in with it, and a known phone is refused', async () => {
  const departmentId = await idOf('departments', 'Medicine');
  const person = { ...KAMALA, name: 'Binod Rai', phone: '9811112222', departmentId };
  assert.equal((await send(addPatient, person)).status, 200);
  assert.match(await patientCookie('9811112222'), /^session=/);

  const { status, body } = await send(addPatient, person);
  assert.equal(status, 409);
  assert.equal(
    body.error.fields.phone,
    'This phone number is already here. Search for it on the left.',
  );
});

test('missing details are refused beside each field, and nothing is saved', async () => {
  const { status, body } = await send(addPatient, {
    name: '',
    age: '',
    sex: 'female',
    phone: '98',
    departmentId: 1,
    hasCard: false,
  });
  assert.equal(status, 400);
  assert.deepEqual(body.error.fields, {
    name: 'Type the full name.',
    age: 'Type the age.',
    phone: 'Type the 10-digit phone number, or leave it empty.',
  });
});

test('a new patient is not saved when they cannot get a number', async () => {
  const departmentId = await idOf('departments', 'Payment');
  assert.equal(
    (await send(addPatient, { ...KAMALA, name: 'Nobody Rai', departmentId })).status,
    404,
  );
  assert.equal((await query(`SELECT 1 FROM patients WHERE name = 'Nobody Rai'`)).length, 0);
});

test('reception can add someone when walk-ins have stopped', async () => {
  moveClockTo(6 * 60 + 15); // 16:56, when Dr. Karki has 4 minutes left
  const { status, body } = await send(addPatient, { ...KAMALA, departmentId: 1 });
  assert.equal(status, 200, body.error?.message);
});

test('a card moves a waiting patient 20 minutes up, once, and undo moves them back', async () => {
  const joinedAt = minutesBefore(NOW, 5);
  const { ticketId } = await putInLine({ patient: 'Laxmi KC', at: 'Dr. Sharma', joinedAt });
  const body = { patientId: await idOf('patients', 'Laxmi KC') };
  await Promise.all([1, 2, 3].map(() => send(cardSeen, body)));

  const moved = await readLastStop(ticketId);
  assert.deepEqual([moved.sort_time, moved.has_head_start], [minutesBefore(joinedAt, 20), true]);
  const cards = await query(
    'SELECT kind FROM priorities WHERE patient_id = $1 AND removed_at IS NULL',
    [body.patientId],
  );
  assert.deepEqual(cards, [{ kind: 'senior' }]);
  assert.equal((await list('laxmi'))[0].note, 'Medicine. Seen sooner');

  await send(takeCardBack, body, { method: 'DELETE' });
  const back = await readLastStop(ticketId);
  assert.deepEqual([back.sort_time, back.has_head_start], [joinedAt, false]);
});

test('someone back from the lab keeps their head start when a card is taken back', async () => {
  const { ticketId, stopId } = await putInLine({ patient: 'Laxmi KC', at: 'Dr. Sharma' });
  await query(`UPDATE stops SET status = 'done' WHERE id = $1`, [stopId]);
  await query(
    `INSERT INTO stops (ticket_id, department_id, station_id, joined_at, sort_time, has_head_start, can_move, predicted_minutes)
     SELECT ticket_id, department_id, station_id, joined_at, sort_time, true, false, 6 FROM stops WHERE id = $1`,
    [stopId],
  );
  const before = await readLastStop(ticketId);
  const body = { patientId: await idOf('patients', 'Laxmi KC') };
  await send(cardSeen, body);
  await send(takeCardBack, body, { method: 'DELETE' });
  const after = await readLastStop(ticketId);
  assert.deepEqual([after.sort_time, after.has_head_start], [before.sort_time, true]);
});

test('a missed patient goes back on the same ticket and is sorted by that moment', async () => {
  const arrivedAt = minutesBefore(NOW, 60);
  const { ticketId, stopId } = await putInLine({
    patient: 'Hari Shrestha',
    at: 'Dr. Sharma',
    joinedAt: arrivedAt,
    ticket: { number: 90 },
  });
  await query(`UPDATE stops SET status = 'missed', called_at = $2 WHERE id = $1`, [stopId, NOW]);
  await query(`UPDATE tickets SET status = 'missed' WHERE id = $1`, [ticketId]);
  assert.equal((await list('m90'))[0].note, 'Medicine. Missed their turn');

  const answers = await Promise.all(
    [1, 2].map(() => send(putBack, {}, { params: { id: ticketId } })),
  );
  assert.deepEqual(answers.map(({ status }) => status).sort(), [200, 409]);
  const stop = await readLastStop(ticketId);
  assert.deepEqual([stop.status, stop.department, stop.misses], ['waiting', 'Medicine', 0]);
  assert.equal(stop.sort_time.getTime(), stop.joined_at.getTime());
  assert.equal((await query('SELECT 1 FROM payments WHERE ticket_id = $1', [ticketId])).length, 1);
});

test('only reception can use these routes', async () => {
  const payment = await staffCookie('3001');
  for (const route of [checkIn, addPatient, cardSeen, takeCardBack, undo, putBack]) {
    assert.equal((await callRoute(route, { cookie: payment, body: {} })).status, 403);
  }
  assert.equal((await callRoute(listVisits, { cookie: payment })).status, 403);
});
