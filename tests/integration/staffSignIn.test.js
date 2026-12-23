import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { POST as staffSignIn } from '@/app/api/auth/staff-sign-in/route';
import { findSignedInUser } from '@/lib/auth/session';
import { callRoute } from '@/tests/integration/callRoute';
import { moveClockTo, staffCookie } from '@/tests/integration/signIn';
import { setUpTestDatabase } from '@/tests/integration/testDatabase';

setUpTestDatabase('staff_sign_in');
beforeEach(() => moveClockTo(0));

function tryPin(staffNo, pin) {
  return callRoute(staffSignIn, { body: { staffNo, pin } });
}

function whoHas(cookie) {
  return findSignedInUser(new Request('http://test', { headers: { cookie } }));
}

test('the right PIN signs a doctor in with their own station', async () => {
  const user = await whoHas(await staffCookie('1002'));
  assert.equal(user.role, 'doctor');
  assert.equal(user.name, 'Dr. Sharma');
  assert.equal(user.stationName, 'Dr. Sharma');
  assert.equal(user.accountId, null);
});

test('a wrong PIN and an unknown number give the same answer', async () => {
  const wrongPin = await tryPin('1003', '000000');
  const wrongNumber = await tryPin('7777', '000000');
  assert.equal(wrongPin.status, 400);
  assert.equal(wrongPin.body.error.message, 'Staff number or PIN is not right.');
  assert.deepEqual(wrongNumber.body, wrongPin.body);
});

test('5 wrong PINs start a wait of 5 minutes', async () => {
  for (let count = 0; count < 4; count += 1) {
    assert.equal((await tryPin('2001', '000000')).body.error.code, 'wrong_pin');
  }
  moveClockTo(0); // the clock keeps running, and the wait begins with the fifth try
  const fifth = await tryPin('2001', '000000');
  assert.equal(fifth.status, 429);
  assert.equal(fifth.body.error.message, 'Too many tries. Wait 5 minutes.');

  assert.equal((await tryPin('2001', '200100')).status, 429);
  moveClockTo(4.5);
  assert.equal((await tryPin('2001', '200100')).body.error.message, 'Too many tries. Wait 1 minute.');
  moveClockTo(10);
  assert.equal((await tryPin('2001', '200100')).status, 200);
});

test('wrong PINs sent at the same moment are all counted', async () => {
  await Promise.all(Array.from({ length: 5 }, () => tryPin('9001', '000000')));
  assert.equal((await tryPin('9001', '900100')).status, 429);
});

test('a right PIN sets the count back to 0', async () => {
  for (let count = 0; count < 4; count += 1) await tryPin('1005', '000000');
  await tryPin('1005', '100500');
  assert.equal((await tryPin('1005', '000000')).body.error.code, 'wrong_pin');
});

test('staff are signed out after one shift of 12 hours', async () => {
  const cookie = await staffCookie('1002');
  moveClockTo(11 * 60);
  assert.equal((await whoHas(cookie)).name, 'Dr. Sharma');
  moveClockTo(12 * 60 + 1);
  assert.equal(await whoHas(cookie), null);
});

test('bad input sent straight to the route is refused', async () => {
  const { status, body } = await tryPin(1002, "' OR 1=1 --");
  assert.equal(status, 400);
  assert.deepEqual(body.error.fields, {
    staffNo: 'Type your 4-digit staff number.',
    pin: 'Type your 6-digit PIN.',
  });
});
