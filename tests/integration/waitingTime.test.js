import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { GET as readTicketRoute } from '@/app/api/ticket/[id]/route';
import { createRandom } from '@/lib/algorithms/random';
import { getPool } from '@/lib/db/pool';
import { withSnapshot } from '@/lib/db/transaction';
import { readDepartmentLine } from '@/lib/repositories/departmentLine';
import { describeLineState, findDepartmentRanges } from '@/lib/services/queue/departmentRanges';
import { readEstimateInput } from '@/lib/services/queue/readEstimateInput';
import { minutesBefore } from '@/db/seed/dates';
import { callRoute } from '@/tests/integration/callRoute';
import { startFresh } from '@/tests/integration/doctor';
import { book, idOf, putInLine, query } from '@/tests/integration/hospital';
import { moveClockTo, patientCookie } from '@/tests/integration/signIn';
import { NOW, setUpTestDatabase } from '@/tests/integration/testDatabase';

setUpTestDatabase('waiting_time');

const SITA = '9800000001';
let random;

beforeEach(async (t) => {
  await startFresh();
  await query('DELETE FROM breaks');
  await query(`UPDATE appointments SET status = 'cancelled'`);
  globalThis.departmentRanges = undefined;
  // The same luck in every run, so that no test fails by chance.
  random = t.mock.method(Math, 'random', createRandom(1));
});

const waiting = (patient, minutes, rest) =>
  putInLine({ patient, at: 'Dr. Sharma', joinedAt: minutesBefore(NOW, minutes), ...rest });
const closeOtherDoctors = () =>
  query(`UPDATE stations SET status = 'closed' WHERE name IN ('Dr. Karki', 'Dr. Thapa')`);
const minutesFromNow = (time) => (new Date(time) - NOW) / 60_000;

async function readExpected(cookie, ticketId) {
  const { status, body } = await callRoute(readTicketRoute, { cookie, params: { id: ticketId } });
  assert.equal(status, 200);
  return body.place.expected;
}
const readInput = async () => {
  const medicine = await idOf('departments', 'Medicine');
  return withSnapshot((db) => readEstimateInput(db, medicine, NOW.getTime()));
};

test('the phone gets a range for a patient in the line, and now for the next one', async () => {
  await closeOtherDoctors();
  const hari = await waiting('Hari Shrestha', 30);
  await waiting('Gita Basnet', 20);
  const sita = await waiting('Sita Rai', 10);
  const expected = await readExpected(await patientCookie(SITA), sita.ticketId);
  assert.ok(minutesFromNow(expected.from) > 5 && minutesFromNow(expected.to) < 45);
  assert.ok(expected.from < expected.to);

  const first = await readExpected(await patientCookie('9800000002'), hari.ticketId);
  assert.equal(first.from, null);
});

test('no database connection is held while the days are played', async (t) => {
  const { ticketId } = await waiting('Sita Rai', 10);
  const cookie = await patientCookie(SITA);
  const draw = createRandom(2);
  const connectionsInUse = new Set();
  random.mock.restore();
  t.mock.method(Math, 'random', () => {
    connectionsInUse.add(getPool().totalCount - getPool().idleCount);
    return draw();
  });
  await readExpected(cookie, ticketId);
  assert.deepEqual([...connectionsInUse], [0]);
});

test('many phones share one answer, until the line changes or a minute has passed', async () => {
  const { ticketId } = await waiting('Sita Rai', 10);
  const cookie = await patientCookie(SITA);
  const countDraws = async (work) => {
    const before = random.mock.callCount();
    await work();
    return random.mock.callCount() - before;
  };
  const once = await countDraws(() => readExpected(cookie, ticketId));
  assert.ok(once > 1000);

  const tenPhones = () => Promise.all(Array.from({ length: 10 }, () => readExpected(cookie, ticketId)));
  assert.equal(await countDraws(tenPhones), 0);
  await waiting('Hari Shrestha', 30);
  const afterChange = await countDraws(tenPhones);
  assert.ok(afterChange > 0 && afterChange < 5 * once, `${afterChange} after ${once}`);
  moveClockTo(1);
  assert.ok((await countDraws(tenPhones)) > 0);
});

test('an answer belongs to the line that was read, not to what an older phone saw', async () => {
  await waiting('Sita Rai', 10);
  const medicine = await idOf('departments', 'Medicine');
  const time = NOW.getTime();
  await findDepartmentRanges(medicine, 'an older line', time);
  const drawsBefore = random.mock.callCount();
  const lineNow = describeLineState(await readDepartmentLine(getPool(), medicine, time));
  await findDepartmentRanges(medicine, lineNow, time);
  assert.equal(random.mock.callCount(), drawsBefore);
});

test('while nothing changes, the range does not move', async () => {
  await closeOtherDoctors();
  await waiting('Hari Shrestha', 30);
  await waiting('Gita Basnet', 20);
  const { ticketId } = await waiting('Sita Rai', 10);
  const cookie = await patientCookie(SITA);
  const seen = new Set();
  for (let round = 0; round < 10; round += 1) {
    // Forget the time of the answer, but not the range, so that each round has new luck.
    for (const answer of globalThis.departmentRanges?.values() ?? []) answer.time = 0;
    seen.add(JSON.stringify(await readExpected(cookie, ticketId)));
  }
  assert.equal(seen.size, 1);
  assert.ok(minutesFromNow(JSON.parse([...seen][0]).from) > 5);
});

test('a patient nobody can call has no expected time', async () => {
  const { ticketId } = await waiting('Sita Rai', 10, { canMove: false });
  await query(`UPDATE stations SET status = 'closed' WHERE name = 'Dr. Sharma'`);
  assert.equal(await readExpected(await patientCookie(SITA), ticketId), null);
});

test('while a break runs over, there is no expected time until the doctor is back', async () => {
  const { ticketId } = await waiting('Sita Rai', 10);
  const cookie = await patientCookie(SITA);
  const setBreak = (until) =>
    query(`UPDATE stations SET status = 'break', status_until = $1 WHERE name = 'Dr. Sharma'`, [until]);
  await setBreak(minutesBefore(NOW, -15));
  assert.ok(await readExpected(cookie, ticketId));
  await setBreak(minutesBefore(NOW, 1));
  assert.equal(await readExpected(cookie, ticketId), undefined);
  await query(`UPDATE stations SET status = 'open', status_until = NULL WHERE name = 'Dr. Sharma'`);
  assert.ok(await readExpected(cookie, ticketId));
});

test('someone with no doctor yet gets the time when the next one is free', async () => {
  const { ticketId, stopId } = await waiting('Sita Rai', 10);
  await query('UPDATE stops SET station_id = NULL WHERE id = $1', [stopId]);
  const expected = await readExpected(await patientCookie(SITA), ticketId);
  assert.equal(expected.from, null);
});

test('the wait for a called patient comes from the settings', async () => {
  await waiting('Sita Rai', 10);
  const change = `UPDATE settings SET value = $1 WHERE key = 'wait_for_called_minutes'`;
  await query(change, ['7']);
  assert.equal((await readInput()).department.rules.minutesToCome, 7);
  await query(change, ['2']);
});

test('people who may still come are counted, each in one place', async () => {
  const dental = await idOf('departments', 'Dental');
  const medicine = await idOf('departments', 'Medicine');
  await putInLine({ patient: 'Hari Shrestha', at: 'Window 1', fee: 'due' });
  const sent = await putInLine({ patient: 'Gita Basnet', department: 'Dental', at: 'Window 1' });
  await query(
    `INSERT INTO payments (ticket_id, reason, department_id, amount) VALUES ($1, 'ticket', $2, 500)`,
    [sent.ticketId, medicine],
  );
  await book({ patient: 'Bikash Lama', doctor: 'Dr. Karki', startsAt: minutesBefore(NOW, -30) });

  const { department } = await readInput();
  assert.deepEqual(department.paying.map(({ arrival }) => arrival.kind), ['walk_in', 'transfer']);
  assert.deepEqual(department.appointments.map(({ kind }) => kind), ['booking']);
  assert.equal(department.stations.flatMap((station) => station.waiting).length, 0);
  const other = await withSnapshot((db) => readEstimateInput(db, dental, NOW.getTime()));
  assert.deepEqual(other.department.paying, []);
});

test('a free doctor is expected to take a walk-in from another line', async () => {
  await waiting('Hari Shrestha', 30);
  const { ticketId } = await waiting('Sita Rai', 10);
  assert.equal((await readExpected(await patientCookie(SITA), ticketId)).from, null);
});

test('a patient at the lab counts only when the report is due today', async () => {
  const { stopId } = await waiting('Sita Rai', 60);
  await query(
    `UPDATE stops SET status = 'done', called_at = $2, started_at = $2, finished_at = $3 WHERE id = $1`,
    [stopId, minutesBefore(NOW, 40), minutesBefore(NOW, 30)],
  );
  const [visit] = await query('INSERT INTO consultations (stop_id) VALUES ($1) RETURNING id', [stopId]);
  const order = 'INSERT INTO lab_orders (consultation_id, test_id) VALUES ($1, $2)';
  await query(order, [visit.id, await idOf('tests', 'Urine')]);

  const { atLab } = (await readInput()).department;
  assert.equal(atLab.length, 1);
  assert.equal(atLab[0].leftDoctorAt, minutesBefore(NOW, 30).getTime());
  await query(order, [visit.id, await idOf('tests', 'Blood culture')]);
  assert.deepEqual((await readInput()).department.atLab, []);
});
