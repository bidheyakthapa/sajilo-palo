import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { POST as settle } from '@/app/api/payment/route';
import { POST as putBack } from '@/app/api/reception/tickets/[id]/put-back/route';
import { POST as callNext } from '@/app/api/station/call-next/route';
import { minutesBefore, timeInNepal } from '@/db/seed/dates';
import { callRoute } from '@/tests/integration/callRoute';
import {
  book,
  idOf,
  putInLine,
  query,
  readLastStop,
  sendEveryoneHome,
} from '@/tests/integration/hospital';
import { moveClockTo, staffCookie } from '@/tests/integration/signIn';
import { NOW, setUpTestDatabase } from '@/tests/integration/testDatabase';

setUpTestDatabase('put_back');
beforeEach(async () => {
  moveClockTo(0);
  await sendEveryoneHome();
});

async function missAndPutBack({ ticketId, stopId }) {
  await query(`UPDATE stops SET status = 'missed', misses = 2, called_at = $2 WHERE id = $1`, [
    stopId,
    NOW,
  ]);
  await query(`UPDATE tickets SET status = 'missed' WHERE id = $1`, [ticketId]);
  const cookie = await staffCookie('2001');
  return callRoute(putBack, { cookie, params: { id: ticketId }, body: {} });
}

/** Hari has an appointment with Dr. Karki, who is on booking duty. */
async function bookHari(clock) {
  const startsAt = timeInNepal('2026-12-22', clock);
  const { id } = await book({ patient: 'Hari Shrestha', doctor: 'Dr. Karki', startsAt });
  return { kind: 'booking', appointment_id: id, arrivedAt: minutesBefore(NOW, 60) };
}

test('a booked patient who is back from the lab goes back to the same doctor', async () => {
  const ticket = await bookHari('09:45');
  const first = await putInLine({ patient: 'Hari Shrestha', at: 'Dr. Karki', ticket });
  await query(`UPDATE stops SET status = 'done' WHERE id = $1`, [first.stopId]);
  const [{ id: stopId }] = await query(
    `INSERT INTO stops (ticket_id, department_id, station_id, joined_at, sort_time, has_head_start,
       can_move, predicted_minutes)
     SELECT ticket_id, department_id, station_id, joined_at, sort_time, true, false, 6
     FROM stops WHERE id = $1 RETURNING id`,
    [first.stopId],
  );
  assert.equal((await missAndPutBack({ ticketId: first.ticketId, stopId })).status, 200);
  const stop = await readLastStop(first.ticketId);
  assert.deepEqual([stop.station, stop.can_move], ['Dr. Karki', false]);
});

test('a booked patient who is put back is sorted by that moment and is not due', async () => {
  const ticket = await bookHari('10:50'); // still in time, if they had not missed their turn
  const visit = await putInLine({ patient: 'Hari Shrestha', at: 'Dr. Karki', ticket });
  await missAndPutBack(visit);
  const stop = await readLastStop(visit.ticketId);
  assert.deepEqual([stop.due_at, stop.sort_time], [null, stop.joined_at]);
});

for (const isBooked of [false, true]) {
  test(`after paying, a ${isBooked ? 'booked patient' : 'walk-in'} still counts from then`, async () => {
    const ticket = isBooked ? await bookHari('10:52') : { arrivedAt: minutesBefore(NOW, 60) };
    const visit = await putInLine({ patient: 'Hari Shrestha', at: 'Window 2', fee: 'due', ticket });
    await missAndPutBack(visit);
    const { id: stopId, joined_at: putBackAt } = await readLastStop(visit.ticketId);
    assert.ok(putBackAt >= NOW);

    await query(`UPDATE stops SET station_id = $2 WHERE id = $1`, [
      stopId,
      await idOf('stations', 'Window 2'),
    ]);
    const cookie = await staffCookie('3002');
    await callRoute(callNext, { cookie, body: {} });
    const { status } = await callRoute(settle, { cookie, body: { stopId, status: 'paid' } });
    assert.equal(status, 200);
    const stop = await readLastStop(visit.ticketId);
    assert.deepEqual([stop.department, stop.sort_time, stop.due_at], ['Medicine', putBackAt, null]);
  });
}

test('someone sent from another clinic is put back as a new visit', async () => {
  const skin = await idOf('departments', 'Skin');
  const visit = await putInLine({ patient: 'Hari Shrestha', at: 'Dr. Sharma' });
  await query(`UPDATE stops SET status = 'done' WHERE id = $1`, [visit.stopId]);
  const [{ id: stopId }] = await query(
    `INSERT INTO stops (ticket_id, department_id, station_id, joined_at, sort_time, has_head_start,
       can_move, predicted_minutes)
     VALUES ($1, $2, $3, $4, $4, true, false, 10) RETURNING id`,
    [visit.ticketId, skin, await idOf('stations', 'Dr. Shah'), NOW],
  );
  await missAndPutBack({ ticketId: visit.ticketId, stopId });
  const stop = await readLastStop(visit.ticketId);
  assert.deepEqual([stop.department, stop.station], ['Skin', 'Dr. Shah']);
  assert.equal(stop.predicted_minutes, 10);
  assert.deepEqual(stop.sort_time, stop.joined_at);
});
