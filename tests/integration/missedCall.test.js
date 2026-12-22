import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { POST as callNext } from '@/app/api/station/call-next/route';
import { POST as didNotCome } from '@/app/api/station/did-not-come/route';
import { minutesBefore } from '@/db/seed/dates';
import { callRoute } from '@/tests/integration/callRoute';
import {
  putInLine,
  query,
  readLastStop,
  readTicketStatus,
  sendEveryoneHome,
} from '@/tests/integration/hospital';
import { moveClockTo, staffCookie } from '@/tests/integration/signIn';
import { NOW, setUpTestDatabase } from '@/tests/integration/testDatabase';

setUpTestDatabase('missed_call');
beforeEach(async () => {
  moveClockTo(0);
  await sendEveryoneHome();
});

const SHARMA = '1002';

const press = (route, cookie, body = {}) => callRoute(route, { cookie, body });
const ago = (minutes) => ({ joinedAt: minutesBefore(NOW, minutes) });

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

test('people with no station yet count as the two who go first', async () => {
  const cookie = await staffCookie(SHARMA);
  const hari = await putInLine({ patient: 'Hari Shrestha', at: 'Dr. Sharma', ...ago(40) });
  await press(callNext, cookie);
  const others = [];
  for (const [patient, minutes] of [
    ['Gita Basnet', 30],
    ['Laxmi KC', 20],
    ['Rojina Maharjan', 10],
  ]) {
    others.push(await putInLine({ patient, at: 'Dr. Sharma', ...ago(minutes), stationId: null }));
  }
  await press(didNotCome, cookie, { stopId: hari.stopId });
  const second = await readLastStop(others[1].ticketId);
  assert.equal((await readLastStop(hari.ticketId)).sort_time - second.sort_time, 1);
});
