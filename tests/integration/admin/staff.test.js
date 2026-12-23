import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { GET as listStaff, POST as addStaff } from '@/app/api/admin/staff/route';
import { POST as blockStaff } from '@/app/api/admin/staff/[id]/block/route';
import { POST as givePin } from '@/app/api/admin/staff/[id]/pin/route';
import { GET as readToday } from '@/app/api/admin/today/route';
import { POST as claimDesk } from '@/app/api/auth/desks/route';
import { POST as staffSignIn } from '@/app/api/auth/staff-sign-in/route';
import { POST as callNext } from '@/app/api/station/call-next/route';
import { claimDesk as claimDeskNow } from '@/lib/services/desks';
import { callRoute } from '@/tests/integration/callRoute';
import { idOf, putInLine, query, readLastStop, sendEveryoneHome } from '@/tests/integration/hospital';
import { moveClockTo, staffCookie } from '@/tests/integration/signIn';
import { setUpTestDatabase } from '@/tests/integration/testDatabase';
import { adminCookie, agree } from '@/tests/integration/admin/adminHelpers';

setUpTestDatabase('admin_staff');
let cookie;
beforeEach(async () => {
  moveClockTo(0);
  await sendEveryoneHome();
  cookie = await adminCookie();
});

const add = (details) =>
  callRoute(addStaff, {
    cookie,
    body: { name: 'Kiran Rai', role: 'payment', staffNo: '3010', pin: '121212', ...details },
  });
const signIn = (staffNo, pin) => callRoute(staffSignIn, { body: { staffNo, pin } });

async function staffId(staffNo) {
  return (await query('SELECT id FROM staff WHERE staff_no = $1', [staffNo]))[0].id;
}

async function send(route, staffNo, body = {}, by = cookie) {
  return callRoute(route, { cookie: by, params: { id: String(await staffId(staffNo)) }, body });
}

const block = (staffNo, by) => agree((more) => send(blockStaff, staffNo, more, by));

test('a new clerk can sign in, and the number cannot be used twice', async () => {
  assert.equal((await add()).status, 200);
  assert.equal((await signIn('3010', '121212')).status, 200);
  const again = await add({ name: 'Someone Else' });
  assert.deepEqual(again.body.error.fields, { staffNo: '3010 is the number of Kiran Rai. Choose another.' });
});

test('two admins who use one number at the same moment do not both succeed', async () => {
  const answers = await Promise.all(['One Person', 'Two Person'].map((name) => add({ name, staffNo: '3011' })));
  assert.deepEqual(answers.map(({ status }) => status).sort(), [200, 409]);
});

test('doctors and patients cannot be added here', async () => {
  for (const role of ['doctor', 'patient', '', 'owner']) {
    assert.deepEqual((await add({ role })).body.error.fields, { role: 'Choose where this person works.' });
  }
});

test('the list has no PIN in it', async () => {
  const { body } = await callRoute(listStaff, { cookie });
  assert.doesNotMatch(JSON.stringify(body), /pin/i);
});

test('a new PIN works at once, also after five wrong tries, and the old one stops', async () => {
  for (let tries = 0; tries < 5; tries += 1) await signIn('2001', '000000');
  assert.equal((await signIn('2001', '200100')).status, 429);
  assert.equal((await send(givePin, '2001', { pin: '654321' })).status, 200);
  assert.equal((await signIn('2001', '654321')).status, 200);
  assert.equal((await signIn('2001', '200100')).status, 400);
  assert.equal((await send(givePin, '2001', { pin: '12345' })).status, 400);
});

test('a new PIN signs the person out everywhere, and they keep their desk', async () => {
  const devices = [await staffCookie('4001'), await staffCookie('4001')];
  assert.equal((await send(givePin, '4001', { pin: '414141' })).status, 200);
  for (const device of devices) {
    assert.equal((await callRoute(callNext, { cookie: device, body: {} })).status, 401);
  }
  const again = (await signIn('4001', '414141')).cookie;
  assert.equal((await callRoute(callNext, { cookie: again, body: {} })).status, 200);
});

test('blocking signs someone out at once, and moves the patients at their desk', async () => {
  const sarita = await staffCookie('3002');
  const called = await putInLine({ patient: 'Hari Shrestha', at: 'Window 2', fee: 'due' });
  await callRoute(callNext, { cookie: sarita, body: {} });
  const waiting = await putInLine({ patient: 'Gita Basnet', at: 'Window 2', fee: 'due' });

  const { question, answer } = await block('3002');
  assert.match(question, /2 patients are at Window 2\. They move to another open desk\./);
  assert.equal(answer.status, 200);
  assert.equal((await callRoute(callNext, { cookie: sarita, body: {} })).status, 401);
  assert.equal((await signIn('3002', '300200')).status, 400);
  for (const { ticketId } of [called, waiting]) {
    const stop = await readLastStop(ticketId);
    assert.deepEqual([stop.status, stop.station, stop.misses], ['waiting', 'Window 1', 0]);
  }
  const [desk] = await query(`SELECT staff_id, status FROM stations WHERE name = 'Window 2'`);
  assert.deepEqual([desk.staff_id, desk.status], [null, 'closed']);
});

test('someone who is blocked comes back only when the admin says so', async () => {
  await block('4002');
  assert.equal((await send(givePin, '4002', { pin: '111111' })).status, 409);
  assert.equal((await send(givePin, '4002', { pin: '111111', letsBackIn: true })).status, 200);
  assert.equal((await signIn('4002', '111111')).status, 200);
});

test('a request that was on its way when someone was blocked cannot open a desk', async () => {
  const user = { role: 'pharmacy', staffId: await staffId('5002') };
  await block('5002');
  await assert.rejects(claimDeskNow(user, await idOf('stations', 'Pharmacy 2')), { status: 401 });
});

test('claiming a desk and being blocked at the same moment never leaves an open, empty desk', async () => {
  await add({ name: 'Quick One', role: 'lab', staffNo: '4010' });
  const quick = (await signIn('4010', '121212')).cookie;
  const stationId = await idOf('stations', 'Lab 2');
  const { question } = (await send(blockStaff, '4010')).body;
  await Promise.all([
    callRoute(claimDesk, { cookie: quick, body: { stationId } }),
    send(blockStaff, '4010', { agreedTo: question }),
  ]);
  const [desk] = await query('SELECT staff_id, status FROM stations WHERE id = $1', [stationId]);
  assert.deepEqual([desk.staff_id, desk.status], [null, 'closed']);
});

test('the last admin cannot be blocked, not even by two admins who block each other', async () => {
  const alone = await send(blockStaff, '9001');
  assert.deepEqual([alone.status, alone.body.error.code], [409, 'last_admin']);

  await add({ name: 'Second Admin', role: 'admin', staffNo: '9002' });
  const second = (await signIn('9002', '121212')).cookie;
  const questions = [(await send(blockStaff, '9002')).body.question, (await send(blockStaff, '9001', {}, second)).body.question];
  const answers = await Promise.all([
    send(blockStaff, '9002', { agreedTo: questions[0] }),
    send(blockStaff, '9001', { agreedTo: questions[1] }, second),
  ]);
  const left = await query(`SELECT 1 FROM staff WHERE role = 'admin' AND pin_hash <> 'blocked'`);
  assert.equal(left.length, 1);
  assert.equal(answers.filter(({ status }) => status === 200).length, 1);
  const statuses = await Promise.all([cookie, second].map(async (each) => (await callRoute(readToday, { cookie: each })).status));
  assert.deepEqual(statuses.sort(), [200, 401]);
});
