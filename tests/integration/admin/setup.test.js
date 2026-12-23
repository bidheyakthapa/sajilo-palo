import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { GET as readSetup, POST as saveSetup } from '@/app/api/admin/setup/route';
import { POST as callNext } from '@/app/api/station/call-next/route';
import { getPool } from '@/lib/db/pool';
import { withTransaction } from '@/lib/db/transaction';
import { lockDepartments } from '@/lib/db/lockDepartments';
import { joinDoctorLine } from '@/lib/services/queue/joinLine';
import { readQueueRules } from '@/lib/services/queue/queueRules';
import { now } from '@/lib/time/clock';
import { callRoute } from '@/tests/integration/callRoute';
import { idOf, putInLine, query, readLastStop, scannedCookie, sendEveryoneHome, takeNumber } from '@/tests/integration/hospital';
import { moveClockTo, staffCookie } from '@/tests/integration/signIn';
import { setUpTestDatabase } from '@/tests/integration/testDatabase';
import { adminCookie } from '@/tests/integration/admin/adminHelpers';

setUpTestDatabase('admin_setup');
let cookie;
beforeEach(async () => {
  moveClockTo(0);
  await sendEveryoneHome();
  cookie = await adminCookie();
});

async function read() {
  return (await callRoute(readSetup, { cookie })).body;
}

/** Changes the page's values with `edit` and saves them, the way the page does. */
async function save(edit) {
  const setup = await read();
  edit(setup);
  return callRoute(saveSetup, { cookie, body: setup });
}

/** A walk-in from 10:41 and a senior from 11:11 wait for Dr. Sharma, who then calls one. */
async function callOneOfTwo() {
  await sendEveryoneHome();
  const walkIn = await joinMedicine('Hari Shrestha', 0, false);
  const senior = await joinMedicine('Ram Thapa', 30, true);
  await query(`UPDATE stops SET station_id = $1 WHERE status = 'waiting'`, [await idOf('stations', 'Dr. Sharma')]);
  await callRoute(callNext, { cookie: await staffCookie('1002'), body: {} });
  const statuses = [await readLastStop(walkIn), await readLastStop(senior)].map(({ status }) => status);
  return ['walk-in', 'senior'][statuses.indexOf('called')];
}

/** Puts someone in the doctor's line through the queue service, which reads the rules. */
async function joinMedicine(patient, minute, isPriority) {
  moveClockTo(minute);
  const { ticketId, stopId } = await putInLine({ patient, at: 'Dr. Sharma' });
  await query('DELETE FROM stops WHERE id = $1', [stopId]);
  const departmentId = await idOf('departments', 'Medicine');
  const time = now().getTime();
  const arrival = { kind: 'walk_in', arrivedAt: time, appointmentAt: null, isPriority };
  await withTransaction(async (db) => {
    await lockDepartments(db, [departmentId]);
    await joinDoctorLine(db, { ticketId, departmentId, arrival, ownDoctorId: null }, time);
  });
  return ticketId;
}

test('changing the head start changes who is called', async () => {
  assert.equal(await callOneOfTwo(), 'walk-in');
  assert.equal((await save(({ rules }) => (rules.head_start_minutes = 45))).status, 200);
  assert.equal(await callOneOfTwo(), 'senior');
  await save(({ rules }) => (rules.head_start_minutes = 20));
  assert.equal(await callOneOfTwo(), 'walk-in');
});

test('every rule reaches the settings that the services read', async () => {
  await save(({ rules }) => Object.assign(rules, { late_after_minutes: 15, places_back_after_miss: 3 }));
  const rules = await readQueueRules(getPool());
  assert.deepEqual([rules.lateAfterMinutes, rules.placesBackAfterMiss], [15, 3]);
});

test('a new fee counts for the next number, and an old one stays as it was', async () => {
  const sita = await scannedCookie('9800000001');
  assert.equal((await takeNumber(sita, 'Sita Rai', 'Medicine')).status, 200);
  await save(({ departments }) => (departments[0].ticketFee = '650'));
  assert.equal((await takeNumber(await scannedCookie('9800000001'), 'Mohan Rai', 'Medicine')).status, 200);
  const amounts = await query('SELECT amount FROM payments ORDER BY id DESC LIMIT 2');
  assert.deepEqual(amounts.map(({ amount }) => amount), [650, 500]);
});

test('wrong numbers are refused with a message beside the field, and nothing is saved', async () => {
  const before = await read();
  for (const ticketFee of ['-50', '', '12.5', 'abc', null, '10001', '99999999999']) {
    const { status, body } = await save((setup) => {
      setup.departments[0].ticketFee = ticketFee;
      setup.rules.head_start_minutes = 45;
    });
    const message = ticketFee === '10001' ? 'The highest fee is Rs 10,000.' : 'Type a fee of 0 or more.';
    assert.deepEqual([status, body.error.fields], [400, { 'departments.0.ticketFee': message }]);
  }
  for (const value of [-20, 7, 1000, '', null, 'NaN', '20; DROP TABLE settings']) {
    const { status } = await save(({ rules }) => (rules.head_start_minutes = value));
    assert.equal(status, 400, `head start ${value}`);
  }
  assert.deepEqual((await read()).departments, before.departments);
});

test('a payment window cannot get a fee, and a made-up test is refused', async () => {
  const payment = await idOf('departments', 'Payment');
  assert.equal((await save(({ departments }) => (departments[0].id = payment))).status, 404);
  assert.equal((await save(({ tests }) => (tests[0].id = 9999))).status, 404);
});

test('two admins who save at the same moment: one is told, and no change is lost', async () => {
  const [one, two] = [await read(), await read()];
  one.departments[1].ticketFee = '333';
  two.rules.pause_minutes = 10;
  const answers = await Promise.all([one, two].map((body) => callRoute(saveSetup, { cookie, body })));
  assert.deepEqual(answers.map(({ status }) => status).sort(), [200, 409]);
  const after = await read();
  const saved = [after.departments[1].ticketFee === 333, after.rules.pause_minutes === 10];
  assert.equal(saved.filter(Boolean).length, 1);
});
