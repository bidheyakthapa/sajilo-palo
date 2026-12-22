import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { POST as settle } from '@/app/api/payment/route';
import { POST as callNext } from '@/app/api/station/call-next/route';
import { POST as didNotCome } from '@/app/api/station/did-not-come/route';
import { callRoute } from '@/tests/integration/callRoute';
import { putInLine, query, readLastStop, sendEveryoneHome } from '@/tests/integration/hospital';
import { moveClockTo, staffCookie } from '@/tests/integration/signIn';
import { NOW, setUpTestDatabase } from '@/tests/integration/testDatabase';

setUpTestDatabase('break');
beforeEach(async () => {
  moveClockTo(0);
  await sendEveryoneHome();
  await setStation('Dr. Sharma', 'open');
});

const press = (route, cookie, body = {}) => callRoute(route, { cookie, body });
const setStation = (name, status) =>
  query('UPDATE stations SET status = $2, status_until = $3 WHERE name = $1', [name, status, NOW]);

for (const [status, message] of [
  ['paused', 'Your line is paused. Press I am back before you call someone.'],
  ['break', 'You are on a break. Press I am back before you call someone.'],
  ['closed', 'Your line is closed for today.'],
]) {
  test(`Call next says why nobody is called when the line is ${status}`, async () => {
    const cookie = await staffCookie('1002');
    await putInLine({ patient: 'Hari Shrestha', at: 'Dr. Sharma' });
    await setStation('Dr. Sharma', status);
    const answer = await press(callNext, cookie);
    assert.deepEqual([answer.status, answer.body.error.message], [409, message]);
  });
}

test('"Did not come" still works on a break, and calls nobody', async () => {
  const cookie = await staffCookie('1002');
  const { ticketId, stopId } = await putInLine({ patient: 'Hari Shrestha', at: 'Dr. Sharma' });
  const next = await putInLine({ patient: 'Gita Basnet', at: 'Dr. Sharma' });
  await press(callNext, cookie);
  await setStation('Dr. Sharma', 'break');

  assert.deepEqual((await press(didNotCome, cookie, { stopId })).body, { hasCalled: false });
  const stop = await readLastStop(ticketId);
  assert.deepEqual([stop.status, stop.misses], ['waiting', 1]);
  assert.equal((await readLastStop(next.ticketId)).status, 'waiting');
});

test('"Paid, call next" still saves the payment on a break', async () => {
  const cookie = await staffCookie('3002');
  const { ticketId, stopId } = await putInLine({ patient: 'Sita Rai', at: 'Window 2', fee: 'due' });
  await press(callNext, cookie);
  await setStation('Window 2', 'break');
  const answer = await press(settle, cookie, { stopId, status: 'paid' });
  await setStation('Window 2', 'open');
  assert.equal(answer.status, 200);
  assert.equal((await readLastStop(ticketId)).department, 'Medicine');
});
