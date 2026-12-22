import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { POST as checkCode } from '@/app/api/auth/check-code/route';
import { GET as listDesks, POST as claimDesk } from '@/app/api/auth/desks/route';
import { POST as signOut } from '@/app/api/auth/sign-out/route';
import { POST as staffSignIn } from '@/app/api/auth/staff-sign-in/route';
import { POST as callNext } from '@/app/api/station/call-next/route';
import { getPool } from '@/lib/db/pool';
import { callRoute } from '@/tests/integration/callRoute';
import { putInLine, readLastStop } from '@/tests/integration/hospital';
import { getCode, moveClockTo, staffCookie } from '@/tests/integration/signIn';
import { setUpTestDatabase } from '@/tests/integration/testDatabase';

// Prakash (3001) sits at Window 1 and Sarita (3002) at Window 2. Nabin (3003) has no desk.
setUpTestDatabase('desks');
beforeEach(() => moveClockTo(0));

async function readDesk(name) {
  const { rows } = await getPool().query(
    `SELECT stations.id, status, staff_no AS "staffNo" FROM stations
     LEFT JOIN staff ON staff.id = staff_id WHERE stations.name = $1`,
    [name],
  );
  return rows[0];
}

async function claim(cookie, name) {
  const { id } = await readDesk(name);
  return callRoute(claimDesk, { cookie, body: { stationId: id } });
}

async function assertDesk(name, status, staffNo) {
  const desk = await readDesk(name);
  assert.deepEqual([desk.status, desk.staffNo], [status, staffNo]);
}

test('the list shows who sits where', async () => {
  const { body } = await callRoute(listDesks, { cookie: await staffCookie('3001') });
  assert.deepEqual(
    body.map(({ name, isYours, isTaken }) => [name, isYours, isTaken]),
    [
      ['Window 1', true, false],
      ['Window 2', false, true],
      ['Window 3', false, false],
    ],
  );
});

test('a taken desk cannot be picked', async () => {
  const { status, body } = await claim(await staffCookie('3003'), 'Window 1');
  assert.equal(status, 409);
  assert.equal(
    body.error.message,
    'Prakash Bhandari is at Window 1. Please pick another desk.',
  );
  await assertDesk('Window 1', 'open', '3001');
});

test('picking a free desk opens it, and signing out frees it', async () => {
  const cookie = await staffCookie('3003');
  assert.equal((await claim(cookie, 'Window 3')).status, 200);
  await assertDesk('Window 3', 'open', '3003');

  const { setCookie } = await callRoute(signOut, { cookie, body: {} });
  assert.match(setCookie, /^session=; Max-Age=0;/);
  await assertDesk('Window 3', 'closed', null);
  assert.equal((await callRoute(listDesks, { cookie })).status, 401);
});

test('moving to another desk frees the first one', async () => {
  const cookie = await staffCookie('3002');
  await claim(cookie, 'Window 3');
  await assertDesk('Window 3', 'open', '3002');
  await assertDesk('Window 2', 'closed', null);
});

test('two people who pick one desk at the same moment do not both get it', async () => {
  const cookies = [await staffCookie('4001'), await staffCookie('4002')];
  const answers = await Promise.all(cookies.map((cookie) => claim(cookie, 'Lab 2')));
  assert.deepEqual(answers.map(({ status }) => status).sort(), [200, 409]);
});

test('a desk of another place, a made-up desk or no desk is refused', async () => {
  const cookie = await staffCookie('5002');
  assert.equal((await claim(cookie, 'Window 1')).status, 404);
  assert.equal((await callRoute(claimDesk, { cookie, body: { stationId: 999999 } })).status, 404);
  const { status, body } = await callRoute(claimDesk, { cookie, body: { stationId: 'x' } });
  assert.equal(status, 400);
  assert.equal(body.error.message, 'Choose a desk.');
});

test('a doctor who signs out keeps their station', async () => {
  const before = await readDesk('Dr. Sharma');
  await callRoute(signOut, { cookie: await staffCookie('1002'), body: {} });
  assert.deepEqual(await readDesk('Dr. Sharma'), before);
});

test('signing in as someone else on the same browser frees the first desk', async () => {
  const cookie = await staffCookie('5001');
  await assertDesk('Pharmacy 1', 'open', '5001');

  await callRoute(staffSignIn, { cookie, body: { staffNo: '9001', pin: '000000' } });
  await assertDesk('Pharmacy 1', 'open', '5001');

  await callRoute(staffSignIn, { cookie, body: { staffNo: '9001', pin: '900100' } });
  await assertDesk('Pharmacy 1', 'closed', null);
  assert.equal((await callRoute(listDesks, { cookie })).status, 401);
});

test('signing in again as the same person keeps the desk', async () => {
  const cookie = await staffCookie('3001');
  await callRoute(staffSignIn, { cookie, body: { staffNo: '3001', pin: '300100' } });
  await assertDesk('Window 1', 'open', '3001');
  assert.equal((await callRoute(listDesks, { cookie })).status, 401);
});

test('a patient who signs in on a staff browser frees the desk', async () => {
  const cookie = await staffCookie('3001');
  const phone = '9800000001';
  await callRoute(checkCode, { cookie, body: { phone, code: await getCode(phone) } });
  await assertDesk('Window 1', 'closed', null);
});

/** The tests above leave people at some desks. */
async function emptyAllDesks() {
  await getPool().query(
    `UPDATE stations SET staff_id = NULL, status = 'closed'
     FROM departments WHERE departments.id = department_id AND kind <> 'clinic'`,
  );
}

/** Puts people in a payment line and returns their stops, in the same order. */
async function fillLine(desk, patients) {
  const visits = [];
  for (const patient of patients) visits.push(await putInLine({ patient, at: desk, fee: 'due', minutes: 3 }));
  return visits;
}

test('nobody can leave a desk while a patient is called there', async () => {
  await emptyAllDesks();
  const cookie = await staffCookie('5001');
  await claim(cookie, 'Pharmacy 1');
  const { ticketId } = await putInLine({ patient: 'Ram Thapa', at: 'Pharmacy 1', ticket: { number: 91 } });
  await callRoute(callNext, { cookie, body: {} });
  for (const leave of [() => callRoute(signOut, { cookie, body: {} }), () => claim(cookie, 'Pharmacy 2')]) {
    const { status, body } = await leave();
    assert.deepEqual([status, body.error.message], [409, 'Finish with M91 first.']);
  }
  await assertDesk('Pharmacy 1', 'open', '5001');
  assert.equal((await callRoute(listDesks, { cookie })).status, 200);
  assert.equal((await readLastStop(ticketId)).status, 'called');
});

test('people who wait at a desk that closes move to the other open desks', async () => {
  await emptyAllDesks();
  const [prakash, nabin] = [await staffCookie('3001'), await staffCookie('3003')];
  await claim(prakash, 'Window 1');
  await claim(nabin, 'Window 2');
  const visits = await fillLine('Window 1', ['Hari Shrestha', 'Gita Basnet']);

  await claim(prakash, 'Window 3');
  const stations = async () => Promise.all(visits.map(async ({ ticketId }) => (await readLastStop(ticketId)).station));
  assert.deepEqual((await stations()).sort(), ['Window 2', 'Window 3']);

  await callRoute(signOut, { cookie: prakash, body: {} });
  assert.deepEqual(await stations(), ['Window 2', 'Window 2']);
  await callRoute(signOut, { cookie: nabin, body: {} });
  assert.deepEqual(await stations(), [null, null]);

  const sarita = await staffCookie('3002');
  await claim(sarita, 'Window 1');
  await callRoute(callNext, { cookie: sarita, body: {} });
  assert.deepEqual(await stations(), ['Window 1', null]);
});
