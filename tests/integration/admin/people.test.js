import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { POST as addLeave } from '@/app/api/admin/doctors/[id]/leave/route';
import { DELETE as removeLeave } from '@/app/api/admin/doctors/[id]/leave/[leaveId]/route';
import { POST as letDoctorGo } from '@/app/api/admin/doctors/[id]/left/route';
import { POST as staffSignIn } from '@/app/api/auth/staff-sign-in/route';
import { POST as callNext } from '@/app/api/station/call-next/route';
import { callNextAtStation } from '@/lib/services/queue/stationButtons';
import { callRoute } from '@/tests/integration/callRoute';
import { idOf, putInLine, query, readLastStop, sendEveryoneHome } from '@/tests/integration/hospital';
import { moveClockTo, staffCookie } from '@/tests/integration/signIn';
import { setUpTestDatabase } from '@/tests/integration/testDatabase';
import {
  adminCookie,
  agree,
  bookOn,
  cancelAllBookings,
  dayIn,
  readDoctor,
  saveDoctor,
} from '@/tests/integration/admin/adminHelpers';

// Nobody who is booked or waiting is touched without a question first.
// 22 December 2026 is a Tuesday. Dr. Sharma works on Sunday, Tuesday and Thursday from 10 to 2.
setUpTestDatabase('admin_people');
const [SUN, TUE, THU] = [0, 2, 4];
const NEXT_TUESDAY = '2026-12-29';
let cookie;
beforeEach(async () => {
  moveClockTo(0);
  await sendEveryoneHome();
  await cancelAllBookings();
  await query('DELETE FROM leaves WHERE from_date > $1', ['2026-12-21']);
  cookie = await adminCookie();
});

async function sendLeave(doctor, fromDate, toDate) {
  const params = { id: String(await idOf('stations', doctor)) };
  return (more) => callRoute(addLeave, { cookie, params, body: { fromDate, toDate, ...more } });
}

test('leave says how many visits lose their time, and saves only after a yes', async () => {
  await bookOn(NEXT_TUESDAY, '11:00', { patient: 'Sita Rai', doctor: 'Dr. Sharma', kind: 'follow_up' });
  await bookOn(NEXT_TUESDAY, '11:15', { patient: 'Hari Shrestha', doctor: 'Dr. Sharma', kind: 'follow_up' });
  await bookOn(NEXT_TUESDAY, '11:30', { patient: 'Ram Thapa', doctor: 'Dr. Sharma' });
  await bookOn('2026-12-31', '11:00', { patient: 'Maya Tamang', doctor: 'Dr. Sharma', kind: 'follow_up' });

  const send = await sendLeave('Dr. Sharma', NEXT_TUESDAY, NEXT_TUESDAY);
  const first = await send({});
  assert.equal(
    first.body.question,
    '2 booked visits lose their time. The patients are asked to pick another day.\n' +
      '1 booking keeps its time, with another doctor.',
  );
  assert.equal((await readDoctor(cookie, 'Dr. Sharma')).leaves.length, 0);

  assert.equal((await send({ agreedTo: 'yes' })).body.question, first.body.question);
  assert.deepEqual((await send({ agreedTo: first.body.question })).body, { question: null });
  assert.equal((await readDoctor(cookie, 'Dr. Sharma')).leaves.length, 1);
  const visits = await query(`SELECT 1 FROM appointments WHERE status = 'booked'`);
  assert.equal(visits.length, 4, 'nobody is moved or cancelled');
});

test('someone who books after the question makes the admin be asked again', async () => {
  await bookOn(NEXT_TUESDAY, '11:00', { patient: 'Sita Rai', doctor: 'Dr. Sharma', kind: 'follow_up' });
  const send = await sendLeave('Dr. Sharma', NEXT_TUESDAY, NEXT_TUESDAY);
  const { question } = (await send({})).body;
  await bookOn(NEXT_TUESDAY, '11:15', { patient: 'Hari Shrestha', doctor: 'Dr. Sharma', kind: 'follow_up' });
  assert.match((await send({ agreedTo: question })).body.question, /^2 booked visits/);
});

test('leave that touches nobody is saved without a question, and can be taken away', async () => {
  const send = await sendLeave('Dr. Sharma', '2027-01-05', '2027-01-07');
  assert.deepEqual((await send({})).body, { question: null });
  assert.match((await send({})).body.error.message, /already on leave from 5 January to 7 January/);
  const { id, leaves } = await readDoctor(cookie, 'Dr. Sharma');
  const params = { id: String(id), leaveId: String(leaves[0].id) };
  const remove = () => callRoute(removeLeave, { cookie, params, method: 'DELETE' });
  assert.deepEqual([(await remove()).status, (await remove()).status], [200, 409]);
});

test('leave in the past or far away is refused', async () => {
  for (const [from, to] of [['2026-12-21', '2026-12-29'], ['2026-12-29', '2028-01-01'], ['2026-12-29', '2026-12-28']]) {
    assert.equal((await (await sendLeave('Dr. Sharma', from, to))({})).status, 400);
  }
});

test('a removed day and shorter hours count the visits they touch', async () => {
  await bookOn(NEXT_TUESDAY, '13:30', { patient: 'Sita Rai', doctor: 'Dr. Sharma', kind: 'follow_up' });
  await bookOn('2026-12-31', '10:00', { patient: 'Hari Shrestha', doctor: 'Dr. Sharma', kind: 'follow_up' });
  const [sunday, tuesday, thursday] = await Promise.all([SUN, TUE, THU].map((day) => dayIn('Room 2', day)));
  const breaks = [];

  const shorter = { days: [sunday, { ...tuesday, endsAt: '13:00' }, thursday], breaks };
  assert.match((await saveDoctor(cookie, 'Dr. Sharma', shorter)).body.question, /^1 booked visit loses its time/);
  const without = { days: [sunday, tuesday], breaks };
  assert.match((await saveDoctor(cookie, 'Dr. Sharma', without)).body.question, /^1 booked visit loses its time/);
});

test('a new break over a booked time is told too', async () => {
  await bookOn(NEXT_TUESDAY, '12:00', { patient: 'Sita Rai', doctor: 'Dr. Sharma', kind: 'follow_up' });
  const breaks = [{ label: 'Meeting', startsAt: '11:45', minutes: 30 }];
  const { body } = await saveDoctor(cookie, 'Dr. Sharma', { breaks });
  assert.equal(body.question, '1 booked visit falls in a break. The patient is seen after it.');
});

test('leave from today moves the line, and a follow-up leaves it to choose', async () => {
  const sharma = await staffCookie('1002');
  const called = await putInLine({ patient: 'Hari Shrestha', at: 'Dr. Sharma', canMove: true });
  await callRoute(callNext, { cookie: sharma, body: {} });
  const walkIn = await putInLine({ patient: 'Gita Basnet', at: 'Dr. Sharma', canMove: true });
  const followUp = await putInLine({ patient: 'Sita Rai', at: 'Dr. Sharma', canMove: false, ticket: { kind: 'follow_up' } });
  assert.equal((await readLastStop(called.ticketId)).status, 'called');

  const { question, answer } = await agree(await sendLeave('Dr. Sharma', '2026-12-22', '2026-12-22'));
  assert.match(question, /^3 patients are in the line of Dr. Sharma now\. Most move to another doctor\./);
  assert.match(question, /includes the patient who is with Dr. Sharma now/);
  assert.equal(answer.status, 200);

  for (const { ticketId } of [called, walkIn]) {
    const stop = await readLastStop(ticketId);
    assert.equal(stop.status, 'waiting');
    assert.notEqual(stop.station, 'Dr. Sharma');
  }
  assert.equal((await readLastStop(followUp.ticketId)).status, 'cancelled');
});

test('new hours today tell that people are waiting', async () => {
  await putInLine({ patient: 'Hari Shrestha', at: 'Dr. Sharma' });
  const breaks = [{ label: 'Tea', startsAt: '11:30', minutes: 30 }];
  const { body } = await saveDoctor(cookie, 'Dr. Sharma', { breaks });
  assert.equal(body.question, '1 patient waits for Dr. Sharma now. They keep their place, but the wait can change.');
});

test('the same plan in another order is not a change, so nobody is asked', async () => {
  await putInLine({ patient: 'Hari Shrestha', at: 'Dr. Sharma' });
  const { days, breaks } = await readDoctor(cookie, 'Dr. Sharma');
  const plan = { days: days.toReversed(), breaks: breaks.toReversed() };
  assert.equal((await saveDoctor(cookie, 'Dr. Sharma', plan)).body.question, null);
});

test('a doctor who leaves the hospital is signed out, and patients and bookings are looked after', async () => {
  const shah = await staffCookie('1009');
  await bookOn('2026-12-25', '11:00', { patient: 'Sita Rai', doctor: 'Dr. Shah' });
  const params = { id: String(await idOf('stations', 'Dr. Shah')) };
  const { question, answer } = await agree((more) => callRoute(letDoctorGo, { cookie, params, body: more }));
  assert.match(question, /^Dr. Shah is signed out at once/);
  assert.match(question, /1 booked visit loses its time/);
  assert.match(question, /Nobody can book on Friday any more/);
  assert.equal(answer.status, 200);

  assert.equal((await callRoute(callNext, { cookie: shah, body: {} })).status, 401);
  const signIn = await callRoute(staffSignIn, { body: { staffNo: '1009', pin: '100900' } });
  assert.equal(signIn.status, 400);
  const doctor = await readDoctor(cookie, 'Dr. Shah');
  assert.deepEqual([doctor.isBlocked, doctor.days], [true, []]);
  const days = [await dayIn('Room 6', TUE)];
  assert.match((await saveDoctor(cookie, 'Dr. Shah', { days, breaks: [] })).body.error.message, /has left/);
  assert.equal((await callRoute(letDoctorGo, { cookie, params, body: {} })).status, 409);
});

test('a doctor who came in on a day off leaves no patient behind', async () => {
  const rana = await staffCookie('1004');
  const own = `station_id = (SELECT id FROM stations WHERE name = 'Dr. Rana')`;
  await query(`DELETE FROM leaves WHERE ${own}`);
  await query(`DELETE FROM schedules WHERE weekday = 2 AND ${own}`);
  const { ticketId } = await putInLine({ patient: 'Hari Shrestha', at: 'Dr. Sharma', canMove: true });
  assert.deepEqual((await callRoute(callNext, { cookie: rana, body: {} })).body, { hasCalled: true });
  assert.equal((await readLastStop(ticketId)).station, 'Dr. Rana');

  const params = { id: String(await idOf('stations', 'Dr. Rana')) };
  const { question } = await agree((more) => callRoute(letDoctorGo, { cookie, params, body: more }));
  assert.match(question, /1 patient is with Dr\. Rana now\. Most move to another doctor\./);
  const stop = await readLastStop(ticketId);
  assert.equal(stop.status, 'waiting');
  assert.notEqual(stop.station, 'Dr. Rana');
});

test('a press that was on its way when the doctor left calls nobody', async () => {
  const [{ id: staffId }] = await query(`SELECT id FROM staff WHERE staff_no = '1004'`);
  const user = { role: 'doctor', staffId, stationId: await idOf('stations', 'Dr. Rana') };
  const { ticketId } = await putInLine({ patient: 'Hari Shrestha', at: 'Dr. Sharma', canMove: true });
  await assert.rejects(callNextAtStation(user), { status: 401 });
  assert.equal((await readLastStop(ticketId)).status, 'waiting');
});
