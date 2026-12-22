import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { POST as callAgain } from '@/app/api/station/call-again/route';
import { POST as callNext } from '@/app/api/station/call-next/route';
import { POST as didNotCome } from '@/app/api/station/did-not-come/route';
import { minutesBefore } from '@/db/seed/dates';
import { getPool } from '@/lib/db/pool';
import { predictMinutes } from '@/lib/services/queue/predictMinutes';
import { callRoute } from '@/tests/integration/callRoute';
import {
  idOf,
  putInLine,
  query,
  readLastStop,
  readTicketStatus,
  sendEveryoneHome,
} from '@/tests/integration/hospital';
import { moveClockTo, staffCookie } from '@/tests/integration/signIn';
import { NOW, setUpTestDatabase } from '@/tests/integration/testDatabase';

setUpTestDatabase('queue');
beforeEach(async () => {
  moveClockTo(0);
  await sendEveryoneHome();
});

const SHARMA = '1002';
const THAPA = '1003';

const press = (route, cookie, body = {}) => callRoute(route, { cookie, body });
const ago = (minutes) => ({ joinedAt: minutesBefore(NOW, minutes) });

test('a doctor calls the earliest in their own line, even if another line has someone earlier', async () => {
  const cookie = await staffCookie(SHARMA);
  await putInLine({ patient: 'Hari Shrestha', at: 'Dr. Thapa', ...ago(30) });
  const gita = await putInLine({ patient: 'Gita Basnet', at: 'Dr. Sharma', ...ago(10) });
  await putInLine({ patient: 'Laxmi KC', at: 'Dr. Sharma', ...ago(5) });

  assert.deepEqual((await press(callNext, cookie)).body, { hasCalled: true });
  assert.equal((await readLastStop(gita.ticketId)).status, 'called');
});

test('a free doctor takes a walk-in from another line, but never a follow-up', async () => {
  const followUp = await putInLine({
    patient: 'Suman Magar',
    at: 'Dr. Sharma',
    ...ago(20),
    canMove: false,
  });
  const sita = await putInLine({ patient: 'Sita Rai', at: 'Dr. Sharma', ...ago(5) });
  const cookie = await staffCookie(THAPA);
  await press(callNext, cookie);

  const taken = await readLastStop(sita.ticketId);
  assert.deepEqual([taken.station, taken.status], ['Dr. Thapa', 'called']);
  assert.equal(taken.previous_station_id, await idOf('stations', 'Dr. Sharma'));
  assert.equal((await readLastStop(followUp.ticketId)).station, 'Dr. Sharma');
});

test('people with no station keep their turn when others get a line of their own', async () => {
  const first = await putInLine({
    patient: 'Hari Shrestha',
    at: 'Dr. Sharma',
    ...ago(30),
    stationId: null,
  });
  await putInLine({ patient: 'Gita Basnet', at: 'Dr. Sharma', ...ago(10) });
  await press(callNext, await staffCookie(SHARMA));
  const stop = await readLastStop(first.ticketId);
  assert.deepEqual([stop.station, stop.status], ['Dr. Sharma', 'called']);
});

test('with nobody waiting, nothing is called', async () => {
  assert.deepEqual((await press(callNext, await staffCookie(SHARMA))).body, { hasCalled: false });
});

test('nobody can be called before the last patient is finished, or during a break', async () => {
  const cookie = await staffCookie(SHARMA);
  await putInLine({ patient: 'Hari Shrestha', at: 'Dr. Sharma', ticket: { number: 71 } });
  await putInLine({ patient: 'Gita Basnet', at: 'Dr. Sharma', ticket: { number: 72 } });
  await press(callNext, cookie);
  const { status, body } = await press(callNext, cookie);
  assert.deepEqual([status, body.error.message], [409, 'Finish with M71 first.']);

  await sendEveryoneHome();
  await query(
    `UPDATE stations SET status = 'paused', status_until = $1 WHERE name = 'Dr. Sharma'`,
    [NOW],
  );
  const paused = await press(callNext, cookie);
  await query(`UPDATE stations SET status = 'open', status_until = NULL WHERE name = 'Dr. Sharma'`);
  assert.equal(paused.body.error.code, 'on_a_break');
});

test('calling again starts the two minutes again', async () => {
  const cookie = await staffCookie(SHARMA);
  const { ticketId, stopId } = await putInLine({ patient: 'Hari Shrestha', at: 'Dr. Sharma' });
  await press(callNext, cookie);
  moveClockTo(3);
  assert.equal((await press(callAgain, cookie, { stopId })).status, 200);
  const minutes = ((await readLastStop(ticketId)).called_at - NOW) / 60_000;
  assert.ok(minutes >= 3 && minutes < 3.1);
});

test('the first missed call moves a patient behind two others, and the second ends their turn', async () => {
  const cookie = await staffCookie(SHARMA);
  const hari = await putInLine({ patient: 'Hari Shrestha', at: 'Dr. Sharma', ...ago(40) });
  const others = [];
  for (const [patient, minutes] of [
    ['Gita Basnet', 30],
    ['Laxmi KC', 20],
    ['Rojina Maharjan', 10],
  ]) {
    others.push(await putInLine({ patient, at: 'Dr. Sharma', ...ago(minutes) }));
  }
  await press(callNext, cookie);
  assert.equal((await press(didNotCome, cookie, { stopId: hari.stopId })).status, 200);

  const moved = await readLastStop(hari.ticketId);
  assert.deepEqual([moved.status, moved.misses, moved.called_at], ['waiting', 1, null]);
  const laxmi = await readLastStop(others[1].ticketId);
  assert.equal(moved.sort_time - laxmi.sort_time, 1);
  assert.equal((await readLastStop(others[0].ticketId)).status, 'called');

  await query(`UPDATE stops SET status = 'done' WHERE id = $1`, [others[0].stopId]);
  await query(`UPDATE stops SET status = 'cancelled' WHERE id = $1`, [others[1].stopId]);
  await press(callNext, cookie);
  await press(didNotCome, cookie, { stopId: hari.stopId });
  assert.deepEqual(
    [(await readLastStop(hari.ticketId)).status, await readTicketStatus(hari.ticketId)],
    ['missed', 'missed'],
  );
});

test('someone who is alone in the line is not called again at once', async () => {
  const cookie = await staffCookie(SHARMA);
  const { ticketId, stopId } = await putInLine({ patient: 'Hari Shrestha', at: 'Dr. Sharma' });
  await press(callNext, cookie);
  assert.deepEqual((await press(didNotCome, cookie, { stopId })).body, { hasCalled: false });
  assert.equal((await press(didNotCome, cookie, { stopId })).status, 409);
  const stop = await readLastStop(ticketId);
  assert.deepEqual([stop.status, stop.misses], ['waiting', 1]);

  // Now a person decides to call them again.
  assert.deepEqual((await press(callNext, cookie)).body, { hasCalled: true });
  assert.equal((await readLastStop(ticketId)).status, 'called');
});

test('a button that is pressed twice does not count for the next patient', async () => {
  const cookie = await staffCookie(SHARMA);
  const first = await putInLine({ patient: 'Hari Shrestha', at: 'Dr. Sharma', ...ago(20) });
  await putInLine({ patient: 'Gita Basnet', at: 'Dr. Sharma', ...ago(10) });
  await press(callNext, cookie);
  const answers = await Promise.all(
    [1, 2].map(() => press(didNotCome, cookie, { stopId: first.stopId })),
  );
  assert.deepEqual(answers.map(({ status }) => status).sort(), [200, 409]);
  assert.equal((await readLastStop(first.ticketId)).misses, 1);
});

test('predictions come from the last visits at that station, apart for new and follow-up', async () => {
  const stationId = await idOf('stations', 'Dr. Gurung');
  assert.equal(await predictMinutes(getPool(), 'new', stationId), 10);
  for (let count = 0; count < 10; count += 1) {
    const { stopId } = await putInLine({
      patient: 'Aarav Rai',
      department: 'Children',
      at: 'Dr. Gurung',
      ticket: { status: 'done' },
    });
    await query(
      `UPDATE stops SET status = 'done', called_at = $2, started_at = $2, finished_at = $3 WHERE id = $1`,
      [stopId, minutesBefore(NOW, 14), NOW],
    );
  }
  assert.equal(await predictMinutes(getPool(), 'new', stationId), 14);
  assert.equal(await predictMinutes(getPool(), 'followUp', stationId), 6);
  assert.equal(await predictMinutes(getPool(), 'new', null), 10);
});

test('someone who works nowhere yet must choose a desk', async () => {
  const { status, body } = await press(callNext, await staffCookie('3003'));
  assert.deepEqual([status, body.error.message], [409, 'Choose your desk first.']);
});
