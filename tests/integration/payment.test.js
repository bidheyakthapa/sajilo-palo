import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { POST as settle } from '@/app/api/payment/route';
import { POST as callNext } from '@/app/api/station/call-next/route';
import { GET as readCounter } from '@/app/api/station/counter/route';
import { minutesBefore } from '@/db/seed/dates';
import { addPayment } from '@/db/seed/tickets';
import { getPool } from '@/lib/db/pool';
import { callRoute } from '@/tests/integration/callRoute';
import {
  idOf,
  putInLine,
  query,
  readLastStop,
  sendEveryoneHome,
} from '@/tests/integration/hospital';
import { moveClockTo, staffCookie } from '@/tests/integration/signIn';
import { NOW, setUpTestDatabase } from '@/tests/integration/testDatabase';

setUpTestDatabase('payment', 'least-work');
beforeEach(() => moveClockTo(0));

const WINDOW_2 = '3002';

async function callAndSettle(cookie, status) {
  await callRoute(callNext, { cookie, body: {} });
  const { current } = (await callRoute(readCounter, { cookie })).body;
  return callRoute(settle, { cookie, body: { stopId: current.stopId, status } });
}

const readPayments = (ticketId) =>
  query(
    'SELECT reason, status, covers_until, marked_by FROM payments WHERE ticket_id = $1 ORDER BY id',
    [ticketId],
  );

test('Sita pays and gets Dr. Sharma, with her place from check-in', async () => {
  const cookie = await staffCookie(WINDOW_2);
  const [{ id }] = await query(`SELECT max(id) AS id FROM tickets WHERE status = 'active'`);
  moveClockTo(0);
  const { status, body } = await callAndSettle(cookie, 'paid');
  assert.equal(status, 200);
  assert.equal(body.goTo, 'Room 2, Dr. Sharma');

  const [payment] = await readPayments(id);
  assert.deepEqual(payment, {
    reason: 'ticket',
    status: 'paid',
    covers_until: '2026-12-29',
    marked_by: await idOf('staff', 'Sarita Poudel'),
  });
  const stop = await readLastStop(id);
  assert.deepEqual([stop.status, stop.sort_time], ['waiting', NOW]);
});

test('no charge covers 7 days too', async () => {
  await sendEveryoneHome();
  const { ticketId } = await putInLine({
    patient: 'Ram Thapa',
    at: 'Window 2',
    fee: 'due',
    minutes: 3,
  });
  await callAndSettle(await staffCookie(WINDOW_2), 'free');
  const [payment] = await readPayments(ticketId);
  assert.deepEqual([payment.status, payment.covers_until], ['free', '2026-12-29']);
});

test('a place counts from check-in and not from paying', async () => {
  await sendEveryoneHome();
  const cookie = await staffCookie(WINDOW_2);
  const early = { arrivedAt: minutesBefore(NOW, 11) };
  const hari = await putInLine({
    patient: 'Hari Shrestha',
    at: 'Window 1',
    fee: 'due',
    ticket: early,
  });
  const sita = await putInLine({ patient: 'Sita Rai', at: 'Window 2', fee: 'due' });
  await callAndSettle(cookie, 'paid'); // Sita
  await callAndSettle(cookie, 'paid'); // Hari, taken from the other window
  const [first, second] = [await readLastStop(hari.ticketId), await readLastStop(sita.ticketId)];
  assert.ok(first.department === 'Medicine' && first.sort_time < second.sort_time);
});

test('a lab test goes to the lab, medicine to the pharmacy, and both to the lab first', async () => {
  const cookie = await staffCookie(WINDOW_2);
  for (const [reasons, collectFor, department] of [
    [['lab'], 'Lab test', 'Lab'],
    [['pharmacy'], 'Medicine', 'Pharmacy'],
    [['lab', 'pharmacy'], 'Lab test and medicine', 'Lab'],
  ]) {
    await sendEveryoneHome();
    const { ticketId } = await putInLine({ patient: 'Ram Thapa', at: 'Window 2' });
    for (const reason of reasons) await addPayment(getPool(), { ticketId, reason, status: 'due' });
    await callRoute(callNext, { cookie, body: {} });
    const { current } = (await callRoute(readCounter, { cookie })).body;
    assert.deepEqual([current.work.collectFor, current.work.amount], [collectFor, null]);

    await callRoute(settle, { cookie, body: { stopId: current.stopId, status: 'paid' } });
    assert.equal((await readLastStop(ticketId)).department, department);
    assert.ok((await readPayments(ticketId)).every(({ status }) => status === 'paid'));
  }
});

test('the fee of a second clinic leads to that clinic, with a head start', async () => {
  await sendEveryoneHome();
  const { ticketId } = await putInLine({ patient: 'Hari Shrestha', at: 'Window 2' });
  const [skin] = await query(`SELECT * FROM departments WHERE name = 'Skin'`);
  await addPayment(getPool(), { ticketId, reason: 'ticket', status: 'due', clinic: skin });
  const sentAt = (await readLastStop(ticketId)).joined_at;
  await callAndSettle(await staffCookie(WINDOW_2), 'paid');
  const stop = await readLastStop(ticketId);
  assert.deepEqual([stop.department, stop.has_head_start], ['Skin', true]);
  assert.deepEqual(stop.sort_time, minutesBefore(sentAt, 20));
});

test('pressing Paid twice pays once, and never for the next patient', async () => {
  await sendEveryoneHome();
  const cookie = await staffCookie(WINDOW_2);
  await putInLine({ patient: 'Hari Shrestha', at: 'Window 2', fee: 'due' });
  const next = await putInLine({ patient: 'Sita Rai', at: 'Window 2', fee: 'due' });
  await callRoute(callNext, { cookie, body: {} });
  const { stopId } = (await callRoute(readCounter, { cookie })).body.current;
  const answers = await Promise.all(
    [1, 2, 3].map(() => callRoute(settle, { cookie, body: { stopId, status: 'paid' } })),
  );
  assert.deepEqual(answers.map(({ status }) => status).sort(), [200, 409, 409]);
  assert.equal((await readPayments(next.ticketId))[0].status, 'due');
});

test('the screen lists who is next and says when someone is slow to come', async () => {
  await sendEveryoneHome();
  const cookie = await staffCookie(WINDOW_2);
  await putInLine({ patient: 'Hari Shrestha', at: 'Window 2', fee: 'due', ticket: { number: 81 } });
  await putInLine({ patient: 'Sita Rai', at: 'Window 2', fee: 'due', ticket: { number: 82 } });
  await callRoute(callNext, { cookie, body: {} });
  // The limit is 2 minutes. The clock keeps running during a test, so the moment of the call is
  // set here, and each look comes right after the clock is moved.
  await query(`UPDATE stops SET called_at = $1 WHERE status = 'called'`, [NOW]);

  moveClockTo(1.6);
  const { stationName, current, next } = (await callRoute(readCounter, { cookie })).body;
  assert.equal(stationName, 'Window 2');
  assert.ok(next.every((person) => !('patientName' in person)));
  assert.deepEqual(
    [current.code, current.patientName, current.isSlowToCome],
    ['M81', 'Hari Shrestha', false],
  );
  assert.deepEqual(current.work, {
    collectFor: 'Medicine ticket',
    short: 'Ticket',
    amount: 500,
    then: 'Then to the doctor',
  });
  assert.deepEqual(
    next.map(({ code, work }) => [code, work.short]),
    [['M82', 'Ticket']],
  );
  moveClockTo(2.1);
  assert.equal((await callRoute(readCounter, { cookie })).body.current.isSlowToCome, true);
});

test('only a payment window can mark a payment, and only as paid or free', async () => {
  assert.equal(
    (
      await callRoute(settle, {
        cookie: await staffCookie('2001'),
        body: { stopId: 1, status: 'paid' },
      })
    ).status,
    403,
  );
  const { status, body } = await callRoute(settle, {
    cookie: await staffCookie(WINDOW_2),
    body: { stopId: 1, status: 'later' },
  });
  assert.deepEqual([status, body.error.message], [400, 'Choose Paid or No charge.']);
});
