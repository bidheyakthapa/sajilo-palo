import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { DELETE as takeCardBack, POST as cardSeen } from '@/app/api/reception/card/route';
import { GET as listVisits } from '@/app/api/reception/visits/route';
import { minutesBefore } from '@/db/seed/dates';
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

setUpTestDatabase('cards');
beforeEach(async () => {
  moveClockTo(0);
  await sendEveryoneHome();
  await query('UPDATE priorities SET removed_at = now()');
});

const send = async (route, body, options) =>
  callRoute(route, { cookie: await staffCookie('2001'), body, ...options });
const list = async (search) =>
  (await callRoute(listVisits, { cookie: await staffCookie('2001'), search: `search=${search}` }))
    .body.visits;

test('a card moves a waiting patient 20 minutes up, once, and undo moves them back', async () => {
  const joinedAt = minutesBefore(NOW, 5);
  const { ticketId } = await putInLine({ patient: 'Laxmi KC', at: 'Dr. Sharma', joinedAt });
  const body = { patientId: await idOf('patients', 'Laxmi KC') };
  await Promise.all([1, 2, 3].map(() => send(cardSeen, body)));

  const moved = await readLastStop(ticketId);
  assert.deepEqual([moved.sort_time, moved.has_head_start], [minutesBefore(joinedAt, 20), true]);
  const cards = await query(
    'SELECT kind FROM priorities WHERE patient_id = $1 AND removed_at IS NULL',
    [body.patientId],
  );
  assert.deepEqual(cards, [{ kind: 'senior' }]);
  assert.equal((await list('laxmi'))[0].note, 'Medicine. Seen sooner');

  await send(takeCardBack, body, { method: 'DELETE' });
  const back = await readLastStop(ticketId);
  assert.deepEqual([back.sort_time, back.has_head_start], [joinedAt, false]);
});

test('someone back from the lab keeps their head start when a card is taken back', async () => {
  const { ticketId, stopId } = await putInLine({ patient: 'Laxmi KC', at: 'Dr. Sharma' });
  await query(`UPDATE stops SET status = 'done' WHERE id = $1`, [stopId]);
  await query(
    `INSERT INTO stops (ticket_id, department_id, station_id, joined_at, sort_time, has_head_start, can_move, predicted_minutes)
     SELECT ticket_id, department_id, station_id, joined_at, sort_time, true, false, 6 FROM stops WHERE id = $1`,
    [stopId],
  );
  const before = await readLastStop(ticketId);
  const body = { patientId: await idOf('patients', 'Laxmi KC') };
  await send(cardSeen, body);
  await send(takeCardBack, body, { method: 'DELETE' });
  const after = await readLastStop(ticketId);
  assert.deepEqual([after.sort_time, after.has_head_start], [before.sort_time, true]);
});
