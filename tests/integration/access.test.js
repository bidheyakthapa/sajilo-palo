import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { GET as listDesks } from '@/app/api/auth/desks/route';
import { POST as signOut } from '@/app/api/auth/sign-out/route';
import { findPageAccess } from '@/lib/auth/pageAccess';
import { callRoute } from '@/tests/integration/callRoute';
import { moveClockTo, patientCookie, staffCookie } from '@/tests/integration/signIn';
import { setUpTestDatabase } from '@/tests/integration/testDatabase';

setUpTestDatabase('access');
beforeEach(() => moveClockTo(0));

const SITA = '9800000001';

/** What a page decides for the person with this cookie. */
function openPage(roles, cookie) {
  return findPageAccess(new Request('http://test', { headers: cookie ? { cookie } : {} }), roles);
}

test('a page opens for the right role', async () => {
  const { user, homePath, signInPath } = await openPage(['patient'], await patientCookie(SITA));
  assert.equal(user.name, 'Sita Rai');
  assert.deepEqual([homePath, signInPath], [undefined, undefined]);
});

test('someone who is not signed in goes to the right sign-in page', async () => {
  assert.deepEqual(await openPage(['patient']), { signInPath: '/patient/sign-in' });
  assert.deepEqual(await openPage(['admin']), { signInPath: '/staff/sign-in' });
  assert.deepEqual(await openPage(['admin'], 'session=made-up'), { signInPath: '/staff/sign-in' });
});

test('a payment clerk cannot open the admin page, and gets a way back', async () => {
  const { homePath } = await openPage(['admin'], await staffCookie('3001'));
  assert.equal(homePath, '/staff/counter');
});

test('someone with no desk yet is sent to pick one', async () => {
  const { homePath } = await openPage(['admin'], await staffCookie('3003'));
  assert.equal(homePath, '/staff');
});

test('a patient cannot open a staff page or a staff route', async () => {
  const cookie = await patientCookie(SITA);
  assert.equal((await openPage(['doctor'], cookie)).homePath, '/patient');
  const { status, body } = await callRoute(listDesks, { cookie });
  assert.equal(status, 403);
  assert.equal(body.error.message, 'You are not allowed to do this.');
});

test('a doctor cannot use a route for desk staff', async () => {
  assert.equal((await callRoute(listDesks, { cookie: await staffCookie('1002') })).status, 403);
});

test('a route refuses someone who is not signed in', async () => {
  assert.equal((await callRoute(listDesks)).status, 401);
});

test('a patient stays signed in for 30 days', async () => {
  const cookie = await patientCookie(SITA);
  moveClockTo(29 * 24 * 60);
  assert.equal((await openPage(['patient'], cookie)).user.name, 'Sita Rai');
  moveClockTo(30 * 24 * 60 + 1);
  assert.equal((await openPage(['patient'], cookie)).signInPath, '/patient/sign-in');
});

test('after signing out, the old cookie no longer works', async () => {
  const cookie = await patientCookie(SITA);
  await callRoute(signOut, { cookie, body: {} });
  assert.equal((await openPage(['patient'], cookie)).signInPath, '/patient/sign-in');
});

test('signing out twice does no harm', async () => {
  assert.equal((await callRoute(signOut, { cookie: 'session=made-up', body: {} })).status, 200);
});
