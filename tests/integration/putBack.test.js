import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { POST as settle } from '@/app/api/payment/route';
import { POST as putBack } from '@/app/api/reception/tickets/[id]/put-back/route';
import { POST as callNext } from '@/app/api/station/call-next/route';
import { minutesBefore, timeInNepal } from '@/db/seed/dates';
import { callRoute } from '@/tests/integration/callRoute';
import {
  book,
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
