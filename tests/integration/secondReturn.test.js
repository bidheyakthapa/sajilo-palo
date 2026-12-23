import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { GET as listVisits } from '@/app/api/visits/route';
import { GET as readFreeTime } from '@/app/api/consult/free-time/route';
import { POST as callNext } from '@/app/api/station/call-next/route';
import { minutesBefore } from '@/db/seed/dates';
import { callRoute } from '@/tests/integration/callRoute';
import {
  press,
  readDoctor,
  saveVisit,
  SHARMA,
  startFresh,
  startNext,
  undoVisit,
} from '@/tests/integration/doctor';
import { book, putInLine, query } from '@/tests/integration/hospital';
import { moveClockTo, patientCookie, staffCookie } from '@/tests/integration/signIn';
import { NOW, setUpTestDatabase } from '@/tests/integration/testDatabase';

/*
 * A doctor asks for a test and books a return visit. The same day the patient is back with the
 * report, and the doctor decides again.
 */
setUpTestDatabase('second_return');

const FIRST = '2026-12-29T04:15:00.000Z'; // Tuesday 29 December, 10:00
const SECOND = '2026-12-29T04:30:00.000Z';
let cookie;
let stopId;

beforeEach(async () => {
  await startFresh();
  await query('DELETE FROM appointments WHERE starts_at > $1', [new Date('2026-12-23')]);
  cookie = await staffCookie(SHARMA);
  const { ticketId } = await putInLine({
    patient: 'Hari Shrestha',
    at: 'Dr. Sharma',
    joinedAt: minutesBefore(NOW, 20),
  });
  await saveVisit(cookie, await startNext(cookie), { tests: ['Urine'], followUpAt: FIRST });
  await comeBackWithReport(ticketId);
  moveClockTo(30);
  stopId = await startNext(cookie);
});

async function comeBackWithReport(ticketId) {
  await query(`UPDATE stops SET status = 'done' WHERE ticket_id = $1 AND status = 'waiting'`, [
    ticketId,
  ]);
  await query(`UPDATE payments SET status = 'paid' WHERE ticket_id = $1`, [ticketId]);
  await query(`UPDATE lab_orders SET status = 'reported', result = 'Normal', reported_at = $1`, [
    NOW,
  ]);
  await query(
    `INSERT INTO stops (ticket_id, department_id, station_id, joined_at, sort_time, can_move,
       predicted_minutes)
     SELECT ticket_id, department_id, station_id, joined_at, sort_time, false, 6
     FROM stops WHERE ticket_id = $1 ORDER BY id LIMIT 1`,
    [ticketId],
  );
}

const readVisits = () =>
  query(
    `SELECT starts_at AS at, from_consultation_id AS "from" FROM appointments
     WHERE starts_at > '2026-12-23' AND status <> 'cancelled'`,
  );
const readTimes = async () => (await readVisits()).map(({ at }) => at.toISOString());

test('the visit that is booked already shows on the screen, and its own time counts as free', async () => {
  assert.equal((await readDoctor(cookie)).current.returnAt, FIRST);
  const { body } = await callRoute(readFreeTime, { cookie, search: 'from=2026-12-29' });
  assert.equal(body.startsAt, FIRST);
});

test('another time replaces it, and undo brings the first one back', async () => {
  const before = await readVisits();
  assert.equal((await saveVisit(cookie, stopId, { followUpAt: SECOND })).status, 200);
  assert.deepEqual(await readTimes(), [SECOND]);
  assert.equal((await undoVisit(cookie, stopId)).status, 200);
  assert.deepEqual(await readVisits(), before);
});

test('the phone shows the new time only when undo is over', async () => {
  const phone = await patientCookie('9800000002');
  const readPhone = async () => {
    const { upcoming } = (await callRoute(listVisits, { cookie: phone })).body;
    return upcoming.map(({ startsAt }) => startsAt);
  };
  await saveVisit(cookie, stopId, { followUpAt: SECOND });
  assert.deepEqual(await readPhone(), [FIRST]);
  moveClockTo(30 + 11 / 60);
  assert.deepEqual(await readPhone(), [SECOND]);
});

test('the same time stays as it is, also after an undo', async () => {
  const before = await readVisits();
  await saveVisit(cookie, stopId, { followUpAt: FIRST });
  assert.deepEqual(await readVisits(), before);
  await undoVisit(cookie, stopId);
  assert.deepEqual(await readVisits(), before);
});

test('"No need" cancels it, and undo brings it back', async () => {
  const before = await readVisits();
  await saveVisit(cookie, stopId);
  assert.deepEqual(await readTimes(), []);
  await undoVisit(cookie, stopId);
  assert.deepEqual(await readVisits(), before);
});

test('undo is refused when someone else has taken the first time', async () => {
  await saveVisit(cookie, stopId, { followUpAt: SECOND });
  await book({ patient: 'Sita Rai', doctor: 'Dr. Sharma', startsAt: FIRST });
  const { status, body } = await undoVisit(cookie, stopId);
  assert.deepEqual([status, body.error.code], [409, 'too_late']);
  assert.match(body.error.message, /first return visit\.$/);
  assert.equal((await readTimes()).length, 2);
});

test('a visit that the patient cancelled does not come back with an undo', async () => {
  await query(`UPDATE appointments SET status = 'cancelled' WHERE starts_at = $1`, [FIRST]);
  assert.equal((await readDoctor(cookie)).current.returnAt, null);
  await saveVisit(cookie, stopId, { followUpAt: SECOND });
  await undoVisit(cookie, stopId);
  assert.deepEqual(await readTimes(), []);
  assert.equal((await press(callNext, cookie)).status, 409);
});

test('after three visits on one day, undo gives the booking back to the visit that made it', async () => {
  await saveVisit(cookie, stopId, { followUpAt: SECOND, tests: ['Urine'] });
  const [{ ticket_id: ticketId }] = await query('SELECT ticket_id FROM stops WHERE id = $1', [
    stopId,
  ]);
  await comeBackWithReport(ticketId);
  moveClockTo(60);
  const before = await readVisits();
  const thirdStopId = await startNext(cookie);
  await saveVisit(cookie, thirdStopId, { followUpAt: '2026-12-29T04:45:00.000Z' });
  await undoVisit(cookie, thirdStopId);
  assert.deepEqual(await readVisits(), before);
});
