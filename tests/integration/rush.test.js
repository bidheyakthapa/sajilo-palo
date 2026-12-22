import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { POST as addPatient } from '@/app/api/reception/patients/route';
import { POST as settle } from '@/app/api/payment/route';
import { POST as callNext } from '@/app/api/station/call-next/route';
import { GET as readCounter } from '@/app/api/station/counter/route';
import { callRoute } from '@/tests/integration/callRoute';
import { query, scannedCookie, sendEveryoneHome, takeNumber } from '@/tests/integration/hospital';
import { moveClockTo, staffCookie } from '@/tests/integration/signIn';
import { setUpTestDatabase } from '@/tests/integration/testDatabase';

setUpTestDatabase('rush');
beforeEach(async () => {
  moveClockTo(0);
  await sendEveryoneHome();
});

const range = (length) => Array.from({ length }, (_, index) => index);

function addStranger(cookie, index) {
  const person = { name: `Patient ${index}`, age: '30', sex: 'other', phone: '', hasCard: false };
  return callRoute(addPatient, { cookie, body: { ...person, departmentId: 1 } });
}

/** Rules that must hold whatever happened. */
async function assertNothingIsBroken() {
  const twice = await query(
    `SELECT station_id FROM stops WHERE status IN ('called', 'serving') GROUP BY station_id HAVING count(*) > 1`,
  );
  assert.deepEqual(twice, []);
  const lost = await query(
    `SELECT code FROM tickets WHERE status = 'active' AND NOT EXISTS (
       SELECT 1 FROM stops WHERE ticket_id = tickets.id AND status IN ('waiting', 'called', 'serving'))`,
  );
  assert.deepEqual(lost, []);
}

test('20 check-ins at once get 20 different numbers without a gap', async () => {
  const cookie = await staffCookie('2001');
  const answers = await Promise.all(range(20).map((index) => addStranger(cookie, index)));
  assert.ok(answers.every(({ status }) => status === 200));

  const numbers = answers.map(({ body }) => Number(body.code.slice(1))).sort((a, b) => a - b);
  assert.deepEqual(
    numbers,
    range(20).map((index) => numbers[0] + index),
  );
  const lines = await query(
    `SELECT count(*)::integer FROM stops WHERE status = 'waiting' GROUP BY station_id ORDER BY 1`,
  );
  assert.deepEqual(lines, [{ count: 10 }, { count: 10 }], 'both windows get half of them');
  await assertNothingIsBroken();
});

test('one patient who taps 10 times gets one number', async () => {
  const cookie = await scannedCookie('9800000001');
  const answers = await Promise.all(
    range(10).map(() => takeNumber(cookie, 'Sita Rai', 'Medicine')),
  );
  assert.deepEqual(answers.map(({ status }) => status).sort(), [200, ...range(9).map(() => 409)]);
});

test('check-ins, payments and doctors calling at the same time never clash', async () => {
  const reception = await staffCookie('2001');
  const clerks = [await staffCookie('3001'), await staffCookie('3002')];
  const doctors = [await staffCookie('1001'), await staffCookie('1002'), await staffCookie('1003')];
  await Promise.all(range(6).map((index) => addStranger(reception, `early ${index}`)));

  const payOne = async (cookie) => {
    await callRoute(callNext, { cookie, body: {} });
    const { current } = (await callRoute(readCounter, { cookie })).body;
    if (!current) return { status: 200 };
    return callRoute(settle, { cookie, body: { stopId: current.stopId, status: 'paid' } });
  };
  const actions = range(12).flatMap((index) => [
    addStranger(reception, `late ${index}`),
    payOne(clerks[index % 2]),
    callRoute(callNext, { cookie: doctors[index % 3], body: {} }),
  ]);
  const answers = await Promise.all(actions);
  // 409 is a polite refusal, such as "Finish with M14 first". Anything else is a mistake.
  assert.deepEqual(
    answers.filter(({ status }) => status !== 200 && status !== 409),
    [],
  );
  await assertNothingIsBroken();
});
