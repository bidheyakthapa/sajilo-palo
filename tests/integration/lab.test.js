import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { POST as changeDay } from '@/app/api/lab/reports/day/route';
import { GET as listReports } from '@/app/api/lab/reports/route';
import { POST as takeSample } from '@/app/api/lab/sample/route';
import { minutesBefore } from '@/db/seed/dates';
import { callRoute } from '@/tests/integration/callRoute';
import {
  addAfterDoctor,
  attachReport,
  callToDesk,
  LAB,
  sampleNext,
  TODAY,
} from '@/tests/integration/afterDoctor';
import { query, readLastStop, readTicketStatus, sendEveryoneHome } from '@/tests/integration/hospital';
import { moveClockTo, staffCookie } from '@/tests/integration/signIn';
import { setUpTestDatabase } from '@/tests/integration/testDatabase';

setUpTestDatabase('lab');
let lab;
beforeEach(async () => {
  moveClockTo(0);
  await sendEveryoneHome();
  await query('DELETE FROM lab_orders');
  lab = await staffCookie(LAB);
});

const GITA = { patient: 'Gita Basnet', at: 'Lab 1' };

test('the lab sees the tests and their usual day, and not which medicine there is', async () => {
  await addAfterDoctor({ ...GITA, tests: ['Blood culture'], medicines: ['Paracetamol 500 mg'] });
  const current = await callToDesk(lab);
  assert.deepEqual(
    [current.work.then, current.work.age, current.work.short],
    ['From Dr. Sharma, paid', 56, 'Blood culture'],
  );
  const [culture] = current.work.tests;
  assert.deepEqual([culture.usualDays, culture.usualDay], [5, '2026-12-27']);
  assert.deepEqual(current.work.medicines, [{ isPaid: true }]);
  assert.doesNotMatch(JSON.stringify(current), /paracetamol|viral/i);
});

test('a report on the same day brings the patient back to the same doctor, 20 minutes ahead', async () => {
  const { ticketId, orderIds } = await addAfterDoctor({ ...GITA, tests: ['Blood count'] });
  assert.match((await sampleNext(lab, [TODAY])).body.message, /^M\d+ waits here for the report\.$/);
  const atLab = await readLastStop(ticketId);
  assert.deepEqual([atLab.status, await readTicketStatus(ticketId)], ['done', 'active']);

  moveClockTo(40);
  const { body } = await attachReport(lab, { orderId: orderIds[0], result: 'Normal' });
  assert.match(body.message, /^M\d+ is back in the line of Dr. Sharma\.$/);
  const stop = await readLastStop(ticketId);
  assert.deepEqual([stop.station, stop.has_head_start, stop.can_move], ['Dr. Sharma', true, false]);
  assert.deepEqual(stop.sort_time, minutesBefore(stop.joined_at, 20));
});

test('a result with a character that the database refuses is cleaned and saved', async () => {
  const { orderIds } = await addAfterDoctor({ ...GITA, tests: ['Blood count'] });
  await sampleNext(lab, [TODAY]);
  const attached = await attachReport(lab, { orderId: orderIds[0], result: 'Nor\u0000mal' });
  assert.equal(attached.status, 200);
  const [{ result }] = await query('SELECT result FROM lab_orders');
  assert.equal(result, 'Normal');
});

test('with one quick and one slow test, the patient goes home until both are ready', async () => {
  const tests = ['Blood count', 'Blood culture'];
  const { ticketId, orderIds } = await addAfterDoctor({ ...GITA, tests });
  const sampled = await sampleNext(lab, [TODAY, '2026-12-27']);
  assert.match(sampled.body.message, /can go home. The report is due on Sunday 27 December/);
  assert.equal(await readTicketStatus(ticketId), 'waiting_report');

  await attachReport(lab, { orderId: orderIds[0], result: 'Normal' });
  assert.equal((await readLastStop(ticketId)).department, 'Lab');
  assert.equal(await readTicketStatus(ticketId), 'waiting_report');
});

test('two reports that arrive at the same moment bring the patient back once', async () => {
  for (let round = 0; round < 5; round += 1) {
    await sendEveryoneHome();
    const tests = ['Blood count', 'Urine'];
    const { ticketId, orderIds } = await addAfterDoctor({ ...GITA, tests });
    await sampleNext(lab, [TODAY, TODAY]);
    const answers = await Promise.all(
      orderIds.map((orderId) => attachReport(lab, { orderId, result: 'Normal' })),
    );
    assert.deepEqual(answers.map(({ status }) => status), [200, 200]);
    assert.equal((await readLastStop(ticketId)).station, 'Dr. Sharma');
  }
});

test('when no doctor is left, the patient is not lost and comes back another day', async () => {
  const others = `WHERE name IN ('Dr. Karki', 'Dr. Thapa')`;
  await query(`UPDATE stations SET status = 'closed' ${others}`);
  const dayIsOver = `UPDATE schedules SET ends_at = '11:00' WHERE weekday = 2 AND station_id =
    (SELECT id FROM stations WHERE name = 'Dr. Sharma')`;
  const goneHome = `UPDATE stations SET status = 'closed' WHERE name = 'Dr. Sharma'`;
  for (const leave of [goneHome, dayIsOver]) {
    moveClockTo(0);
    await sendEveryoneHome();
    const { ticketId, orderIds } = await addAfterDoctor({ ...GITA, tests: ['Blood count'] });
    await sampleNext(lab, [TODAY]);
    await query(leave);
    moveClockTo(30);
    const { body } = await attachReport(lab, { orderId: orderIds[0], result: 'Normal' });
    assert.match(body.message, /^M\d+ can go home, and comes back to see Dr. Sharma for free/);
    assert.equal(await readTicketStatus(ticketId), 'waiting_report');
    await query(`UPDATE stations SET status = 'open' WHERE name = 'Dr. Sharma'`);
  }
  await query(`UPDATE schedules SET ends_at = '14:00' WHERE weekday = 2 AND ends_at = '11:00'`);
  await query(`UPDATE stations SET status = 'open' ${others}`);
});

test('a report can move to another day, and then the patient who waits may go home', async () => {
  const { ticketId, orderIds } = await addAfterDoctor({ ...GITA, tests: ['Blood count'] });
  await sampleNext(lab, [TODAY]);
  const body = { orderId: orderIds[0], expectedOn: '2026-12-23' };
  const { status } = await callRoute(changeDay, { cookie: lab, body });
  assert.deepEqual([status, await readTicketStatus(ticketId)], [200, 'waiting_report']);
});

test('the day must be from today to 30 days from now', async () => {
  const { ticketId } = await addAfterDoctor({ ...GITA, tests: ['Blood count'] });
  for (const day of ['2026-12-21', '2027-01-22']) {
    const { status, body } = await sampleNext(lab, [day]);
    const message = 'Choose a day from today to 30 days from now.';
    assert.deepEqual([status, body.error.message], [400, message]);
    assert.deepEqual(body.error.fields, { 'tests.0.expectedOn': message });
  }
  for (const day of ['', 'tomorrow', '2026-02-31']) {
    const { body } = await sampleNext(lab, [day]);
    assert.equal(body.error.message, 'Choose the day when the report is ready.');
  }
  assert.equal((await readLastStop(ticketId)).status, 'called');
});

test('Sample taken pressed twice counts once, and never for the next patient', async () => {
  await addAfterDoctor({ ...GITA, tests: ['Blood count'] });
  const next = await addAfterDoctor({ patient: 'Laxmi KC', at: 'Lab 1', tests: ['Urine'] });
  const { stopId, work } = await callToDesk(lab);
  const tests = [{ orderId: work.tests[0].orderId, expectedOn: TODAY }];
  const answers = await Promise.all(
    [1, 2].map(() => callRoute(takeSample, { cookie: lab, body: { stopId, tests } })),
  );
  assert.deepEqual(answers.map(({ status }) => status).sort(), [200, 409]);
  assert.equal((await readLastStop(next.ticketId)).status, 'called');
});

test('only the lab can take samples and see its list', async () => {
  for (const staffNo of ['3001', '5001', '1002']) {
    const cookie = await staffCookie(staffNo);
    assert.equal((await callRoute(listReports, { cookie })).status, 403);
    assert.equal((await callRoute(takeSample, { cookie, body: {} })).status, 403);
  }
});

// This one is last, because a new day frees every desk.
test('late reports come first, then those of today, then other days', async () => {
  for (const [patient, day] of [
    ['Hari Shrestha', '2026-12-27'],
    ['Gita Basnet', '2026-12-23'],
    ['Laxmi KC', '2026-12-22'],
  ]) {
    await addAfterDoctor({ patient, at: 'Lab 1', tests: ['Blood culture'] });
    await sampleNext(lab, [day]);
  }
  moveClockTo(24 * 60);
  const { body } = await callRoute(listReports, { cookie: await staffCookie(LAB) });
  assert.deepEqual(
    body.reports.map(({ patientName, due }) => [patientName, due]),
    [
      ['Laxmi KC', 'late'],
      ['Gita Basnet', 'today'],
      ['Hari Shrestha', 'later'],
    ],
  );
});
