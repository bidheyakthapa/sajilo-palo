import assert from 'node:assert/strict';
import { test } from 'node:test';
import { POST as settle } from '@/app/api/payment/route';
import { POST as callNext } from '@/app/api/station/call-next/route';
import { GET as readCounter } from '@/app/api/station/counter/route';
import { describeLostAnswer } from '@/components/staff/counter/describeLostAnswer';
import { sendJson } from '@/lib/api/request';
import { callRoute } from '@/tests/integration/callRoute';
import { putInLine, query, sendEveryoneHome } from '@/tests/integration/hospital';
import { moveClockTo, staffCookie } from '@/tests/integration/signIn';
import { setUpTestDatabase } from '@/tests/integration/testDatabase';

setUpTestDatabase('lost_answer');

/** The request reaches the server and is saved, but the connection breaks before the answer. */
function loseAnswers(t, route, cookie) {
  t.mock.method(globalThis, 'fetch', async (path, options) => {
    const headers = { ...options.headers, cookie };
    const answer = await route(new Request(`http://test${path}`, { ...options, headers }), {});
    assert.equal(answer.status, 200);
    throw new TypeError('connection reset');
  });
}

test('Hari pays, the answer is lost, and the next patient is not marked as paid', async (t) => {
  moveClockTo(0);
  await sendEveryoneHome();
  const cookie = await staffCookie('3001');
  const hari = { patient: 'Hari Shrestha', at: 'Window 1', fee: 'due', ticket: { number: 81 } };
  await putInLine(hari);
  const next = await putInLine({ ...hari, patient: 'Sita Rai', ticket: { number: 82 } });
  await callRoute(callNext, { cookie, body: {} });
  const readScreen = async () => (await callRoute(readCounter, { cookie })).body.current;

  const before = await readScreen();
  loseAnswers(t, settle, cookie);
  const press = sendJson('POST', '/api/payment', { stopId: before.stopId, status: 'paid' });
  await assert.rejects(press, { code: 'no_answer', message: /^No answer came\./ });

  const now = await readScreen();
  assert.equal(
    describeLostAnswer(before, now),
    'M81 is not at your desk any more. This is M82 now.',
  );

  // A second press before the screen has changed still names the first patient.
  const again = { stopId: before.stopId, status: 'paid' };
  assert.equal((await callRoute(settle, { cookie, body: again })).status, 409);
  const [{ status }] = await query('SELECT status FROM payments WHERE ticket_id = $1', [
    next.ticketId,
  ]);
  assert.equal(status, 'due');
});
