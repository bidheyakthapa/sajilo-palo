import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { POST as callNext } from '@/app/api/station/call-next/route';
import { POST as didNotCome } from '@/app/api/station/did-not-come/route';
import { POST as leave } from '@/app/api/station/leave/route';
import { minutesBefore } from '@/db/seed/dates';
import {
  press,
  readDoctor,
  saveVisit,
  SHARMA,
  startFresh,
  startNext,
  THAPA,
  undoVisit,
} from '@/tests/integration/doctor';
import { putInLine, query, readLastStop, sendEveryoneHome } from '@/tests/integration/hospital';
import { staffCookie } from '@/tests/integration/signIn';
import { NOW, setUpTestDatabase } from '@/tests/integration/testDatabase';

setUpTestDatabase('undo_called');
beforeEach(startFresh);

const ago = (minutes) => ({ joinedAt: minutesBefore(NOW, minutes) });
const waiting = (patient, minutes, at = 'Dr. Sharma') =>
  putInLine({ patient, at, ...ago(minutes) });

test('a patient taken from another doctor goes back, unless that doctor has gone home', async () => {
  const [sharma, thapa] = [await staffCookie(SHARMA), await staffCookie(THAPA)];
  for (const [leaves, station] of [
    [false, 'Dr. Thapa'],
    [true, 'Dr. Sharma'],
  ]) {
    await sendEveryoneHome();
    await waiting('Hari Shrestha', 20);
    const stopId = await startNext(sharma);
    const gita = await waiting('Gita Basnet', 10, 'Dr. Thapa');
    await saveVisit(sharma, stopId);
    assert.equal((await readLastStop(gita.ticketId)).station, 'Dr. Sharma');
    if (leaves) await press(leave, thapa);
    assert.equal((await undoVisit(sharma, stopId)).status, 200);
    const stop = await readLastStop(gita.ticketId);
    assert.deepEqual([stop.station, stop.status], [station, 'waiting']);
  }
});

test('a patient who was moved here earlier stays here after an undo', async () => {
  const [sharma, thapa] = [await staffCookie(SHARMA), await staffCookie(THAPA)];
  await waiting('Hari Shrestha', 20);
  const stopId = await startNext(sharma);
  const gita = await waiting('Gita Basnet', 10, 'Dr. Thapa');
  await press(leave, thapa);
  await query(`UPDATE stops SET station_id = (SELECT id FROM stations WHERE name = 'Dr. Sharma')
     WHERE id = ${gita.stopId}`);
  await query(`UPDATE stations SET status = 'open' WHERE name = 'Dr. Thapa'`);
  await saveVisit(sharma, stopId);
  await undoVisit(sharma, stopId);
  assert.equal((await readLastStop(gita.ticketId)).station, 'Dr. Sharma');
});

test('undo still works after the next patient did not come', async () => {
  const cookie = await staffCookie(SHARMA);
  await waiting('Hari Shrestha', 30);
  await waiting('Gita Basnet', 20);
  await waiting('Laxmi KC', 10);
  const stopId = await startNext(cookie);
  await saveVisit(cookie, stopId);
  await press(didNotCome, cookie, { stopId: (await readDoctor(cookie)).current.stopId });
  assert.equal((await undoVisit(cookie, stopId)).status, 200);
  const { current, line } = await readDoctor(cookie);
  assert.deepEqual([current.stopId, line.length], [stopId, 2]);
});

test('undo and the call of the next desk at the same moment: one of them wins', async () => {
  const sharma = await staffCookie(SHARMA);
  const windows = [await staffCookie('3001'), await staffCookie('3002')];
  for (let round = 0; round < 8; round += 1) {
    await sendEveryoneHome();
    const { ticketId } = await waiting('Hari Shrestha', 20);
    const stopId = await startNext(sharma);
    await saveVisit(sharma, stopId, { medicines: ['ORS'] });
    const [undone] = await Promise.all([
      undoVisit(sharma, stopId),
      ...windows.map((cookie) => press(callNext, cookie)),
    ]);
    const { status, department } = await readLastStop(ticketId);
    const expected = undone.status === 200 ? ['serving', 'Medicine'] : ['called', 'Payment'];
    assert.deepEqual([status, department], expected);
    // Clear the desk for the next round.
    await query(`UPDATE stops SET status = 'cancelled' WHERE status IN ('called', 'serving')`);
  }
});
