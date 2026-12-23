import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GET as listDesks } from '@/app/api/auth/desks/route';
import { POST as signOut } from '@/app/api/auth/sign-out/route';
import { POST as staffSignIn } from '@/app/api/auth/staff-sign-in/route';
import { insertRow } from '@/db/seed/rows';
import { testPin } from '@/db/seed/testPin';
import { addFinishedVisit } from '@/db/seed/tickets';
import { getPool } from '@/lib/db/pool';
import { openHospital } from '@/lib/services/openHospital';
import { callRoute } from '@/tests/integration/callRoute';
import {
  idOf,
  putInLine,
  query,
  readLastStop,
  readTicketStatus,
} from '@/tests/integration/hospital';
import { moveClockTo, staffCookie } from '@/tests/integration/signIn';
import { NOW, setUpTestDatabase } from '@/tests/integration/testDatabase';

setUpTestDatabase('open_hospital');

const DAY = 24 * 60;

/** Someone who saw a doctor today, with a test that is not ready yet. */
async function addWaitingForReport(patient, status) {
  const visit = await putInLine({ patient, at: 'Dr. Sharma', ticket: { status } });
  await query(`UPDATE stops SET status = 'cancelled' WHERE id = $1`, [visit.stopId]);
  const seen = {
    ticketId: visit.ticketId,
    doctor: 'Dr. Sharma',
    endedAt: NOW,
    minutes: 5,
    summary: '',
  };
  const { id } = await addFinishedVisit(getPool(), seen);
  const testId = await idOf('tests', 'Blood culture');
  await insertRow(getPool(), 'lab_orders', {
    consultation_id: id,
    test_id: testId,
    status: 'sampled',
    expected_on: '2026-12-27',
  });
  return visit;
}

test('on the same day nothing changes', async () => {
  moveClockTo(0);
  const { ticketId } = await putInLine({ patient: 'Hari Shrestha', at: 'Dr. Sharma' });
  await openHospital();
  assert.equal(await readTicketStatus(ticketId), 'active');
});

test('the first request of a new day cleans up once, even when many arrive together', async () => {
  moveClockTo(0);
  const waiting = await putInLine({ patient: 'Gita Basnet', at: 'Dr. Sharma' });
  const seen = await putInLine({ patient: 'Laxmi KC', at: 'Dr. Thapa' });
  await query(`UPDATE stops SET status = 'done' WHERE id = $1`, [seen.stopId]);
  await insertRow(getPool(), 'consultations', { stop_id: seen.stopId });
  const slow = await addWaitingForReport('Rojina Maharjan', 'waiting_report');
  const unready = await addWaitingForReport('Suman Magar', 'active');
  await query(`UPDATE stations SET status = 'break', status_until = $1 WHERE name = 'Dr. Thapa'`, [
    NOW,
  ]);

  moveClockTo(DAY - 3 * 60);
  const clerk = await staffCookie('3001');
  const answers = await Promise.all(
    Array.from({ length: 8 }, () => callRoute(listDesks, { cookie: clerk })),
  );
  assert.ok(answers.every(({ body }) => body.every((desk) => !desk.isTaken && !desk.isYours)));

  assert.equal((await readLastStop(waiting.ticketId)).status, 'cancelled');
  assert.deepEqual(
    await Promise.all(
      [waiting, seen, slow, unready].map(({ ticketId }) => readTicketStatus(ticketId)),
    ),
    ['missed', 'done', 'waiting_report', 'waiting_report'],
  );
  const stations =
    await query(`SELECT DISTINCT departments.kind = 'clinic' AS "isClinic", status, staff_id IS NULL AS "isFree"
    FROM stations JOIN departments ON departments.id = department_id ORDER BY 1`);
  assert.deepEqual(stations, [
    { isClinic: false, status: 'closed', isFree: true },
    { isClinic: true, status: 'open', isFree: false },
  ]);
  const [{ count }] = await query(
    `SELECT count(*)::integer FROM appointments WHERE status = 'booked' AND starts_at < $1`,
    ['2026-12-23'],
  );
  assert.equal(count, 0);
});

test('a ticket that waited 30 days for its patient is closed', async () => {
  const [{ id }] = await query(`SELECT id FROM tickets WHERE status = 'waiting_report' LIMIT 1`);
  await query(
    `UPDATE lab_orders SET status = 'reported', result = 'Clear', reported_at = $1
     WHERE status = 'sampled'`,
    [NOW],
  );
  moveClockTo(30 * DAY);
  await openHospital();
  assert.equal(await readTicketStatus(id), 'waiting_report');
  moveClockTo(31 * DAY);
  await openHospital();
  assert.equal(await readTicketStatus(id), 'done');
});

test('12 people who sign in or out at once do not freeze the site', async () => {
  const staffNos = ['2001', '3001', '3002', '3003', '4001', '4002', '5001', '5002', '9001'];
  staffNos.push('1001', '1002', '1003');
  moveClockTo(40 * DAY + 8 * 60); // in the evening
  const oldCookies = await Promise.all(staffNos.map(staffCookie));

  moveClockTo(41 * DAY - 8 * 60); // the next morning, 8 hours into their 12-hour sessions
  const signIns = await Promise.all(
    staffNos.map((staffNo, index) => {
      const body = { staffNo, pin: testPin(staffNo) };
      return callRoute(staffSignIn, { cookie: oldCookies[index], body });
    }),
  );
  assert.ok(signIns.every(({ status }) => status === 200));

  const signOuts = await Promise.all(
    signIns.map(({ cookie }) => callRoute(signOut, { cookie, body: {} })),
  );
  assert.ok(signOuts.every(({ status }) => status === 200));
});

test('when every connection is busy, a request fails and does not wait for ever', async () => {
  const pool = getPool();
  const realLimit = pool.options.connectionTimeoutMillis;
  assert.ok(realLimit > 0);
  const busy = await Promise.all(Array.from({ length: 10 }, () => pool.connect()));

  pool.options.connectionTimeoutMillis = 200; // the real limit is too long for a test
  await assert.rejects(openHospital(), /timeout/);
  pool.options.connectionTimeoutMillis = realLimit;
  busy.forEach((connection) => connection.release());
  await openHospital();
});
