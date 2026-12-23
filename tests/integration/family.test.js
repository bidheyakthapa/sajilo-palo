import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { setTimeout } from 'node:timers/promises';
import { GET as familyRoute, POST as addRoute } from '@/app/api/family/route';
import { GET as hospitalRoute } from '@/app/api/hospital/route';
import { withTransaction } from '@/lib/db/transaction';
import { callRoute } from '@/tests/integration/callRoute';
import { putInLine, query } from '@/tests/integration/hospital';
import { moveClockTo, patientCookie } from '@/tests/integration/signIn';
import { NOW, setUpTestDatabase } from '@/tests/integration/testDatabase';

setUpTestDatabase('family');
const SITA = '9800000001';
const HARI = '9800000002';
before(() => moveClockTo(0)); // Tuesday 22 December, 10:41

const readFamily = async (phone) =>
  (await callRoute(familyRoute, { cookie: await patientCookie(phone) })).body;

const add = async (phone, details) => send(await patientCookie(phone), details);

function send(cookie, details) {
  const body = { name: 'Asha Rai', age: '10', sex: 'female', relation: 'daughter', hasAgreed: false };
  return callRoute(addRoute, { cookie, body: { ...body, ...details } });
}

test('the list says who is in line and who has a senior card', async () => {
  const { ticketId } = await putInLine({
    patient: 'Aarav Rai',
    department: 'Children',
    at: 'Dr. Gurung',
  });
  const [sita, aarav, mohan] = await readFamily(SITA);
  assert.deepEqual([sita.name, sita.relation, sita.age], ['Sita', 'self', 34]);
  assert.deepEqual(sita.numbers, []);
  assert.deepEqual(aarav.numbers, [{ ticketId, code: 'C1', isInLine: true }]);
  assert.deepEqual([mohan.card, aarav.card], ['senior', null]);
});

test('a child is added without an agreement, only to the own account', async () => {
  assert.equal((await add(HARI)).status, 200);
  const [row] = await query(`SELECT birth_year, agreed_at FROM patients WHERE name = 'Asha Rai'`);
  assert.deepEqual(row, { birth_year: 2016, agreed_at: null });
  assert.deepEqual((await readFamily(HARI)).map(({ name }) => name), ['Hari', 'Asha']);
  assert.equal((await readFamily(SITA)).length, 3);
});

test('an adult is added only after agreeing, and the moment is saved', async () => {
  const mother = { name: 'Devi Shrestha', age: '68', relation: 'mother' };
  const { status, body } = await add(HARI, mother);
  const message = 'An adult must agree before you add them.';
  assert.deepEqual([status, body.error.message], [400, message]);
  assert.equal((await query(`SELECT id FROM patients WHERE name = 'Devi Shrestha'`)).length, 0);

  assert.equal((await add(HARI, { ...mother, hasAgreed: true })).status, 200);
  const [row] = await query(`SELECT agreed_at FROM patients WHERE name = 'Devi Shrestha'`);
  assert.ok(row.agreed_at >= NOW);
});

/** Lets two requests check the names, but nobody can be added until both of them wait. */
async function sendBothBeforeAnyIsSaved(cookie, details) {
  let answers;
  await withTransaction(async (db) => {
    await db.query('LOCK TABLE patients IN SHARE MODE');
    answers = [send(cookie, details), send(cookie, details)];
    // Asked outside this transaction, which would see the same old answer every time.
    const findWaiting = `SELECT 1 FROM pg_stat_activity
      WHERE datname = current_database() AND wait_event_type = 'Lock'`;
    while ((await query(findWaiting)).length < 2) await setTimeout(20);
  });
  return Promise.all(answers);
}

test('the same person is added once, even twice at the same moment', async () => {
  const child = { name: 'Rita Shrestha', age: '9' };
  const cookie = await patientCookie(HARI);
  const answers = await sendBothBeforeAnyIsSaved(cookie, child);
  assert.deepEqual(answers.map(({ status }) => status).sort(), [200, 409]);

  const { status, body } = await add(HARI, { ...child, name: ' rita   SHRESTHA ' });
  const message = 'rita is already in your family.';
  assert.deepEqual([status, body.error.fields], [409, { name: message }]);
  assert.equal((await add(HARI, { ...child, age: '3' })).status, 200);
  assert.equal((await add(SITA, child)).status, 200);
});

test('the hospital page shows fees, waits, doctors and who is away', async () => {
  const { body } = await callRoute(hospitalRoute, { cookie: await patientCookie(HARI) });
  assert.deepEqual([body.title, body.closedOn], ['Open until 5:00', 'Closed on Saturday']);

  const [medicine] = body.departments;
  assert.deepEqual([medicine.name, medicine.ticketFee], ['Medicine', 500]);
  assert.equal(typeof medicine.waitMinutes, 'number');
  assert.deepEqual(medicine.doctors.map(({ name, detail, status }) => [name, detail, status]), [
    ['Dr. Karki', 'Sunday to Friday', 'Here'],
    ['Dr. Sharma', 'Sunday, Tuesday, Thursday', 'Here'],
    ['Dr. Thapa', 'Sunday to Thursday', 'Here'],
    // The leave ends on Saturday 26 December, and the next working day is Monday.
    ['Dr. Rana', 'Back on 28 December', 'Away'],
  ]);
});
