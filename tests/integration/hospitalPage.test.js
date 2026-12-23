import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { POST as takeNumber } from '@/app/api/check-in/route';
import { GET as readPage } from '@/app/api/hospital/route';
import { callRoute } from '@/tests/integration/callRoute';
import { startFresh } from '@/tests/integration/doctor';
import { idOf, putInLine, query, scannedCookie } from '@/tests/integration/hospital';
import { moveClockTo, patientCookie } from '@/tests/integration/signIn';
import { setUpTestDatabase } from '@/tests/integration/testDatabase';

// Tuesday 22 December. Dr. Karki works until 5:00 and everyone else until 4:00 or 2:00, but
// Dr. Karki is on leave.
setUpTestDatabase('hospital_page');
const HARI = '9800000002';
const HALF_PAST_FOUR = 349; // minutes after 10:41

beforeEach(async () => {
  await startFresh();
  await query('DELETE FROM leaves');
  await query(
    `INSERT INTO leaves (station_id, from_date, to_date)
     SELECT id, '2026-12-22', '2026-12-22' FROM stations WHERE name = 'Dr. Karki'`,
  );
});

/** The title, and every status that stands beside a doctor. */
async function read() {
  const { body } = await callRoute(readPage, { cookie: await patientCookie(HARI) });
  const statuses = body.departments.flatMap(({ doctors }) => doctors.map(({ status }) => status));
  return { title: body.title, statuses: new Set(statuses) };
}

test('it is open until the last doctor who is here goes home', async () => {
  const { title, statuses } = await read();
  assert.equal(title, 'Open until 4:00');
  assert.ok(statuses.has('Here'));
});

test('when the hours of everyone are over, it is closed, although it is not 5:00 yet', async () => {
  moveClockTo(HALF_PAST_FOUR);
  const { title, statuses } = await read();
  assert.equal(title, 'Closed now');
  assert.ok(statuses.has('Gone home') && !statuses.has('Here'));
});

test('when everyone has pressed "Leave for today", it is closed', async () => {
  await query(`UPDATE stations SET status = 'closed' WHERE name LIKE 'Dr.%'`);
  assert.equal((await read()).title, 'Closed now');
});

test('a doctor who still sees the last people is closed for someone new', async () => {
  moveClockTo(HALF_PAST_FOUR);
  await putInLine({ patient: 'Gita Basnet', at: 'Dr. Thapa' });
  assert.equal((await read()).title, 'Closed now');

  const body = {
    patientId: await idOf('patients', 'Hari Shrestha'),
    departmentId: await idOf('departments', 'Medicine'),
  };
  const { status, body: answer } = await callRoute(takeNumber, {
    cookie: await scannedCookie(HARI),
    body,
  });
  assert.deepEqual([status, answer.error.code], [409, 'walk_ins_stopped']);
});

// The last one, because the hours stay changed.
test('a doctor who works until 6:00 keeps it open after 5:00', async () => {
  await query(
    `UPDATE schedules SET ends_at = '18:00'
     WHERE weekday = 2 AND station_id = (SELECT id FROM stations WHERE name = 'Dr. Thapa')`,
  );
  moveClockTo(399); // 5:20
  const { title, statuses } = await read();
  assert.equal(title, 'Open until 6:00');
  assert.ok(statuses.has('Here'));
});
