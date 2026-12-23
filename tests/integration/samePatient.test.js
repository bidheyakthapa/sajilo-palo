import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { setTimeout as wait } from 'node:timers/promises';
import { POST as addPatient } from '@/app/api/reception/patients/route';
import { POST as undo } from '@/app/api/reception/tickets/[id]/undo/route';
import { lockDepartments } from '@/lib/db/lockDepartments';
import { withTransaction } from '@/lib/db/transaction';
import { callRoute } from '@/tests/integration/callRoute';
import { idOf, query, readLastStop, sendEveryoneHome } from '@/tests/integration/hospital';
import { moveClockTo, staffCookie } from '@/tests/integration/signIn';
import { setUpTestDatabase } from '@/tests/integration/testDatabase';

/*
 * The first answer of the server is lost, so the clerk presses "Print number" again. Only the
 * question stops a second patient who does not exist.
 */
setUpTestDatabase('same_patient');

const KAMALA = { name: 'Kamala Rai', age: '55', sex: 'female', phone: '', hasCard: false };

beforeEach(async () => {
  moveClockTo(0);
  await sendEveryoneHome();
  // Everyone from the last test gets another name, so each test counts from zero.
  await query(`UPDATE patients SET name = 'Someone Else' WHERE lower(name) LIKE 'kamala%'`);
});

async function add(more) {
  const departmentId = await idOf('departments', 'Medicine');
  const body = { ...KAMALA, departmentId, ...more };
  return callRoute(addPatient, { cookie: await staffCookie('2001'), body });
}

async function countKamalas() {
  const [{ count }] = await query(
    `SELECT count(*)::integer FROM patients WHERE lower(name) = 'kamala rai'`,
  );
  return count;
}

async function countWaiting() {
  const [{ count }] = await query(
    `SELECT count(*)::integer FROM pg_stat_activity
     WHERE datname = current_database() AND wait_event_type = 'Lock'`,
  );
  return count;
}

/** Holds Payment until every press waits for it, and only then lets them go on. */
async function atTheSameMoment(presses) {
  const answers = await withTransaction(async (db) => {
    await lockDepartments(db, [await idOf('departments', 'Payment')]);
    const sent = presses.map(add);
    while ((await countWaiting()) < sent.length) await wait(20);
    return { sent };
  });
  return Promise.all(answers.sent);
}

const questionAbout = (code) =>
  `Kamala Rai, 55, already has number ${code}. Print ${code}, or is this another person?`;

test('the second press saves nothing, and offers the number that exists', async () => {
  const { body: first } = await add();
  const { status, body } = await add();
  assert.equal(status, 200);
  assert.equal(body.question, questionAbout(first.code));
  assert.deepEqual(body.number, { ...first, existedBefore: true });
  assert.equal(await countKamalas(), 1);
});

test('another person with the same name and age gets their own number', async () => {
  const { body: first } = await add();
  const { body: second } = await add({ agreedTo: questionAbout(first.code) });
  assert.equal(second.question, undefined);
  assert.notEqual(second.code, first.code);
  assert.equal(await countKamalas(), 2);
});

test('when that answer is lost too, the clerk is asked about the newest number', async () => {
  const { body: first } = await add();
  const agreedTo = questionAbout(first.code);
  const { body: second } = await add({ agreedTo });
  assert.equal((await add({ agreedTo })).body.question, questionAbout(second.code));
  assert.equal((await add()).body.question, questionAbout(second.code));
  assert.equal(await countKamalas(), 2);
});

test('several presses at the same moment add one patient', async () => {
  const skin = await idOf('departments', 'Skin');
  const answers = await atTheSameMoment([{}, { departmentId: skin }, {}]);
  assert.ok(answers.every(({ status }) => status === 200));
  assert.equal(answers.filter(({ body }) => !body.question).length, 1);
  assert.equal(await countKamalas(), 1);

  const [{ body }] = answers.filter((answer) => answer.body.question);
  const yes = { agreedTo: body.question };
  const again = await atTheSameMoment([yes, yes, yes]);
  assert.equal(again.filter((answer) => !answer.body.question).length, 1);
  assert.equal(await countKamalas(), 2);
});

test('small and big letters and spaces make no other person', async () => {
  await add();
  assert.ok((await add({ name: '  kamala   RAI ' })).body.question);
});

test('nothing is asked about another name, age or sex', async () => {
  await add();
  for (const more of [{ name: 'Kamala Rana' }, { age: '54' }, { sex: 'other' }]) {
    const { body } = await add(more);
    assert.deepEqual([body.question, typeof body.code], [undefined, 'string']);
  }
});

test('nothing is asked when the first one is not in a line any more', async () => {
  const { body: first } = await add();
  const cookie = await staffCookie('2001');
  await callRoute(undo, { cookie, body: {}, params: { id: first.ticketId } });
  const { body: second } = await add();
  assert.equal(second.question, undefined);
});

test('the number is printed with the place where they must go now', async () => {
  const { body: first } = await add();
  const { id } = await readLastStop(first.ticketId);
  await query(
    `UPDATE stops SET status = 'called', called_at = joined_at,
       station_id = (SELECT id FROM stations WHERE name = 'Window 2') WHERE id = $1`,
    [id],
  );
  assert.equal((await add()).body.number.goTo, 'Window 2');
});

test('a phone number that is added only at the second press changes nothing', async () => {
  const { body: first } = await add();
  const { body } = await add({ phone: '9811114444' });
  assert.equal(body.question, questionAbout(first.code));
  assert.deepEqual(await query(`SELECT id FROM accounts WHERE phone = '9811114444'`), []);
  assert.equal(await countKamalas(), 1);
});

test('with a phone at both presses, the number can be printed too', async () => {
  const phone = '9811115555';
  const { body: first } = await add({ phone });
  const { body } = await add({ phone });
  assert.equal(body.number.code, first.code);
  const other = await add({ phone, agreedTo: body.question });
  assert.deepEqual([other.status, other.body.error.code], [409, 'phone_in_use']);
  assert.equal(await countKamalas(), 1);
});

test('a department that does not exist is still not found', async () => {
  assert.equal((await add({ departmentId: 9999 })).status, 404);
});
