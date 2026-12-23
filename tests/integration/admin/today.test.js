import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { GET as listDesks } from '@/app/api/admin/desks/route';
import { POST as closeDesk } from '@/app/api/admin/desks/[id]/close/route';
import { POST as openDesk } from '@/app/api/admin/desks/[id]/open/route';
import { GET as readToday } from '@/app/api/admin/today/route';
import { POST as putBack } from '@/app/api/reception/tickets/[id]/put-back/route';
import { POST as callNext } from '@/app/api/station/call-next/route';
import { callRoute } from '@/tests/integration/callRoute';
import { book, idOf, putInLine, query, readLastStop, sendEveryoneHome } from '@/tests/integration/hospital';
import { moveClockTo, staffCookie } from '@/tests/integration/signIn';
import { NOW, setUpTestDatabase } from '@/tests/integration/testDatabase';
import { adminCookie, agree } from '@/tests/integration/admin/adminHelpers';

setUpTestDatabase('admin_today');
let cookie;
beforeEach(async () => {
  moveClockTo(0);
  await sendEveryoneHome();
  await query(`UPDATE stations SET status = 'open', status_until = NULL WHERE name LIKE 'Dr.%'`);
  cookie = await adminCookie();
});

const today = async () => (await callRoute(readToday, { cookie })).body;
const sit = (route, desk, body) => async (more = {}) =>
  callRoute(route, { cookie, params: { id: String(await idOf('stations', desk)) }, body: { ...body, ...more } });

test('an empty hospital has no waits and nothing to look at', async () => {
  const { patientCount, waitingCount, averageWait, longestWait, problems } = await today();
  assert.deepEqual([patientCount, waitingCount, averageWait, longestWait], [0, 0, null, null]);
  assert.deepEqual(problems, []);
});

test('waits count from the first line, and never from "Put back"', async () => {
  // Hari joins at 10:41 and is called at 11:01. Gita joins at 10:51 and still waits at 11:11.
  await putInLine({ patient: 'Hari Shrestha', at: 'Dr. Sharma' });
  moveClockTo(10);
  const gita = await putInLine({ patient: 'Gita Basnet', at: 'Dr. Thapa' });
  moveClockTo(20);
  await callRoute(callNext, { cookie: await staffCookie('1002'), body: {} });
  moveClockTo(30);
  const { patientCount, waitingCount, averageWait, longestWait } = await today();
  assert.deepEqual([patientCount, waitingCount, averageWait, longestWait], [2, 1, 20, 20]);

  await query(`UPDATE stops SET status = 'missed' WHERE ticket_id = $1`, [gita.ticketId]);
  await query(`UPDATE tickets SET status = 'missed' WHERE id = $1`, [gita.ticketId]);
  const params = { id: String(gita.ticketId) };
  const back = await callRoute(putBack, { cookie: await staffCookie('2001'), params, body: {} });
  assert.equal(back.status, 200);
  assert.equal((await today()).longestWait, 20);
});

test('the minutes before an appointment are not a wait', async () => {
  // Bikash is booked for 11:11 and comes at 10:41. The call is at 11:16.
  const startsAt = new Date(NOW.getTime() + 30 * 60_000);
  const appointment = await book({ patient: 'Bikash Lama', doctor: 'Dr. Sharma', startsAt });
  const ticket = { kind: 'booking', appointment_id: appointment.id };
  await putInLine({ patient: 'Bikash Lama', at: 'Dr. Sharma', ticket });
  moveClockTo(10);
  assert.equal((await today()).longestWait, 0);
  moveClockTo(35);
  assert.equal((await today()).longestWait, 5);
  await callRoute(callNext, { cookie: await staffCookie('1002'), body: {} });
  assert.equal((await today()).averageWait, 5);
});

test('each doctor has a wait and a status, and nobody has a name of a patient', async () => {
  await putInLine({ patient: 'Hari Shrestha', at: 'Dr. Sharma' });
  const until = new Date(NOW.getTime() + 29 * 60_000);
  await query(`UPDATE stations SET status = 'break', status_until = $1 WHERE name = 'Dr. Thapa'`, [until]);
  await query(`UPDATE stations SET status = 'closed' WHERE name = 'Dr. Pradhan'`);

  const { doctors, ...rest } = await today();
  const find = (name) => doctors.find((doctor) => doctor.name === name);
  assert.deepEqual([find('Dr. Sharma').status, find('Dr. Sharma').waitMinutes], ['Open', 10]);
  assert.deepEqual([find('Dr. Thapa').status, find('Dr. Thapa').waitMinutes], ['On a break until 11:10', 29]);
  assert.deepEqual([find('Dr. Pradhan').status, find('Dr. Pradhan').waitMinutes], ['Gone home', null]);
  assert.equal(find('Dr. Karki').takesBookings, true);
  assert.equal(find('Dr. Rana'), undefined, 'not at work on Tuesday');
  assert.doesNotMatch(JSON.stringify({ doctors, rest }), /Hari|Shrestha/);
});

test('after the hours, a doctor has gone home only when no patient is left', async () => {
  const waiting = await putInLine({ patient: 'Hari Shrestha', at: 'Dr. Sharma' });
  moveClockTo(200); // 14:01, and Dr. Sharma works until 2:00
  const find = async () => (await today()).doctors.find(({ name }) => name === 'Dr. Sharma');
  assert.deepEqual([(await find()).status, (await find()).waitMinutes], ['Open', 10]);

  await query(`UPDATE stops SET status = 'done' WHERE ticket_id = $1`, [waiting.ticketId]);
  assert.deepEqual([(await find()).status, (await find()).waitMinutes], ['Gone home', null]);
});

test('a slow lab is a problem, and opening the second desk sends new patients there', async () => {
  for (const patient of ['Hari Shrestha', 'Gita Basnet', 'Ram Thapa', 'Maya Tamang']) {
    await putInLine({ patient, at: 'Lab 1', minutes: 5 });
  }
  const [problem] = (await today()).problems;
  assert.equal(problem.title, 'The lab is slow.');
  assert.equal(problem.detail, '4 patients are waiting about 20 minutes.');
  assert.deepEqual([problem.desk.name, problem.desk.label], ['Lab 2', 'Open a second lab desk']);

  const { desks } = (await callRoute(listDesks, { cookie })).body;
  const { freeStaff } = desks.find(({ name }) => name === 'Lab 2');
  assert.deepEqual(freeStaff.map(({ name }) => name), ['Dipesh Limbu']);
  assert.equal((await sit(openDesk, 'Lab 2', { staffId: freeStaff[0].id })()).status, 200);
  assert.deepEqual((await today()).problems, []);

  // Dipesh signs in and is at his desk already.
  const called = await callRoute(callNext, { cookie: await staffCookie('4002'), body: {} });
  assert.deepEqual(called.body, { hasCalled: true });
  assert.equal((await agree(await sit(closeDesk, 'Lab 2'))).answer.status, 200);
});

test('a desk opens only for someone who can work there and is free', async () => {
  const clerk = (await query(`SELECT id FROM staff WHERE staff_no = '3003'`))[0].id;
  const rekha = (await query(`SELECT id FROM staff WHERE staff_no = '4001'`))[0].id;
  for (const staffId of [clerk, rekha, 9999]) {
    assert.equal((await sit(openDesk, 'Lab 2', { staffId })()).status, 409);
  }
  assert.equal((await sit(openDesk, 'Window 1', { staffId: clerk })()).body.error.message, 'Prakash Bhandari is already at Window 1.');
  assert.equal((await sit(openDesk, 'Dr. Sharma', { staffId: clerk })()).status, 404);
  assert.equal((await sit(closeDesk, 'Dr. Sharma')()).status, 404);
});

test('closing a desk asks when people wait there, and moves them', async () => {
  const { ticketId } = await putInLine({ patient: 'Hari Shrestha', at: 'Window 1', fee: 'due' });
  const { question } = await agree(await sit(closeDesk, 'Window 1'));
  assert.equal(question, '1 patient is at Window 1. They move to another open desk.');
  assert.equal((await readLastStop(ticketId)).station, 'Window 2');
  assert.equal((await sit(closeDesk, 'Window 1')()).status, 409);

  const last = await agree(await sit(closeDesk, 'Window 2'));
  assert.match(last.question, /No other desk is open, so they wait until one opens\./);
  const problem = (await today()).problems.find(({ title }) => title.includes('payment'));
  assert.deepEqual([problem.title, problem.desk.label], ['Nobody is at a payment window.', 'Open a payment window']);
});
