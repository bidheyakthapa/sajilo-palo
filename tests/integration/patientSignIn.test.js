import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { POST as checkCode } from '@/app/api/auth/check-code/route';
import { POST as newPatient } from '@/app/api/auth/new-patient/route';
import { POST as sendCode } from '@/app/api/auth/send-code/route';
import { getPool } from '@/lib/db/pool';
import { callRoute } from '@/tests/integration/callRoute';
import { getCode, moveClockTo, otherCode } from '@/tests/integration/signIn';
import { setUpTestDatabase } from '@/tests/integration/testDatabase';

setUpTestDatabase('patient_sign_in');
beforeEach(() => moveClockTo(0));

const SITA = '9800000001';
const DETAILS = { name: 'Kiran Rai', age: '30', sex: 'female' };

function tryCode(phone, code) {
  return callRoute(checkCode, { body: { phone, code } });
}

async function countRows(table) {
  const { rows } = await getPool().query(`SELECT count(*)::integer AS count FROM ${table}`);
  return rows[0].count;
}

test('the right code signs a patient in, and works only once', async () => {
  const code = await getCode(SITA);
  const { status, body, setCookie } = await tryCode(SITA, code);

  assert.equal(status, 200);
  assert.deepEqual(body, { isNewPhone: false });
  assert.match(setCookie, /^session=[0-9a-f]{64}; Max-Age=2592000; Path=\/; HttpOnly; SameSite=Lax$/);
  assert.equal((await tryCode(SITA, code)).body.error.code, 'code_too_old');
});

test('the database keeps only a hash of the cookie', async () => {
  const { cookie } = await tryCode(SITA, await getCode(SITA));
  const { rows } = await getPool().query('SELECT token_hash FROM sessions');
  assert.ok(rows.every((row) => !cookie.includes(row.token_hash)));
});

test('a wrong code is refused beside the field, and the right one still works', async () => {
  const code = await getCode(SITA);
  const { status, body, cookie } = await tryCode(SITA, otherCode(code));
  const message = 'That code is not right. Check it and try again.';

  assert.equal(status, 400);
  assert.deepEqual(body.error, { code: 'wrong_code', message, fields: { code: message } });
  assert.equal(cookie, undefined);
  assert.equal((await tryCode(SITA, code)).status, 200);
});

test('a code stops working after 5 minutes', async () => {
  const code = await getCode(SITA);
  moveClockTo(6);
  const { body } = await tryCode(SITA, code);
  assert.equal(body.error.message, 'This code is too old. Get a new one.');
});

test('after 5 wrong tries the right code is refused, and a new code works', async () => {
  const code = await getCode(SITA);
  for (let count = 0; count < 5; count += 1) await tryCode(SITA, otherCode(code));

  const { body } = await tryCode(SITA, code);
  assert.equal(body.error.message, 'Too many tries. Get a new code.');
  assert.equal((await tryCode(SITA, await getCode(SITA))).status, 200);
});

test('wrong tries sent at the same moment are all counted', async () => {
  const code = await getCode(SITA);
  await Promise.all(Array.from({ length: 5 }, () => tryCode(SITA, otherCode(code))));
  assert.equal((await tryCode(SITA, code)).body.error.code, 'too_many_tries');
});

test('a new phone number gets an account only after the form', async () => {
  const phone = '9811111111';
  const accountsBefore = await countRows('accounts');
  const code = await getCode(phone);
  const first = await tryCode(phone, code);
  assert.deepEqual(first.body, { isNewPhone: true });
  assert.equal(first.cookie, undefined);
  assert.equal(await countRows('accounts'), accountsBefore);

  const second = await callRoute(newPatient, { body: { phone, code, ...DETAILS } });
  assert.equal(second.status, 200);
  assert.match(second.cookie, /^session=/);

  const { rows } = await getPool().query(
    `SELECT name, birth_year, sex, relation FROM patients
     JOIN accounts ON accounts.id = account_id WHERE phone = $1`,
    [phone],
  );
  assert.deepEqual(rows, [{ name: 'Kiran Rai', birth_year: 1996, sex: 'female', relation: 'self' }]);
});

test('the form for a new patient needs the right code', async () => {
  const phone = '9822222222';
  const code = await getCode(phone);
  const body = { phone, code: otherCode(code), ...DETAILS };
  assert.equal((await callRoute(newPatient, { body })).body.error.code, 'wrong_code');
});

test('a phone number that has an account cannot be added again', async () => {
  const body = { phone: SITA, code: await getCode(SITA), ...DETAILS };
  const { status, body: answer } = await callRoute(newPatient, { body });
  assert.equal(status, 409);
  assert.equal(answer.error.code, 'phone_in_use');
});

test('bad input sent straight to the routes is refused and changes nothing', async () => {
  const codesBefore = await countRows('login_codes');
  const short = await callRoute(sendCode, { body: { phone: '98123' } });
  assert.equal(short.status, 400);
  assert.deepEqual(short.body.error.fields, { phone: 'Type your 10-digit phone number.' });
  assert.equal(await countRows('login_codes'), codesBefore);

  const empty = await callRoute(newPatient, { body: { phone: SITA, code: '1234' } });
  assert.deepEqual(empty.body.error.fields, {
    name: 'Type the full name.',
    age: 'Type the age.',
    sex: 'Choose female, male or other.',
  });
});
