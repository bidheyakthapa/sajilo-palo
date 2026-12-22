import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { POST as callNext } from '@/app/api/station/call-next/route';
import { POST as didNotCome } from '@/app/api/station/did-not-come/route';
import { POST as leave } from '@/app/api/station/leave/route';
import { POST as start } from '@/app/api/station/start/route';
import { minutesBefore } from '@/db/seed/dates';
import {
  countSaved,
  press,
  readDoctor,
  saveVisit,
  SHARMA,
  startFresh,
  startNext,
  THAPA,
  undoVisit,
} from '@/tests/integration/doctor';
import {
  putInLine,
  query,
  readLastStop,
  readTicketStatus,
  scannedCookie,
  sendEveryoneHome,
  takeNumber,
} from '@/tests/integration/hospital';
import { moveClockTo, staffCookie } from '@/tests/integration/signIn';
import { NOW, setUpTestDatabase } from '@/tests/integration/testDatabase';

setUpTestDatabase('undo');
beforeEach(startFresh);

const SECOND = 1 / 60;
const ago = (minutes) => ({ joinedAt: minutesBefore(NOW, minutes) });
const waiting = (patient, minutes, at = 'Dr. Sharma') =>
  putInLine({ patient, at, ...ago(minutes) });

async function expectTooLate(answer, reason) {
  assert.deepEqual(
    [answer.status, answer.body.error.message],
    [409, `It is too late to undo. ${reason}`],
  );
}

test('undo takes back everything, and both patients are where they were', async () => {
  const cookie = await staffCookie(SHARMA);
  const hari = await waiting('Hari Shrestha', 20);
  const laxmi = await waiting('Laxmi KC', 10);
  const stopId = await startNext(cookie);
  const before = [await readLastStop(hari.ticketId), await countSaved(hari.ticketId)];
  await saveVisit(cookie, stopId, {
    tests: ['Blood culture'],
    medicines: ['ORS'],
    followUpAt: '2026-12-29T05:15:00.000Z',
  });
  assert.equal((await countSaved(hari.ticketId)).followUps, 1);

  moveClockTo(9 * SECOND);
  assert.equal((await undoVisit(cookie, stopId)).status, 200);
  assert.deepEqual([await readLastStop(hari.ticketId), await countSaved(hari.ticketId)], before);
  const back = await readLastStop(laxmi.ticketId);
  assert.deepEqual([back.status, back.station, back.called_at], ['waiting', 'Dr. Sharma', null]);
  assert.equal((await readDoctor(cookie)).current.stopId, stopId);

  assert.equal((await saveVisit(cookie, stopId)).status, 200);
  assert.equal((await readLastStop(laxmi.ticketId)).status, 'called');
});

test('a patient who was sent home has an open ticket again', async () => {
  const cookie = await staffCookie(SHARMA);
  const { ticketId } = await waiting('Hari Shrestha', 20);
  const stopId = await startNext(cookie);
  await saveVisit(cookie, stopId);
  assert.equal(await readTicketStatus(ticketId), 'done');
  await undoVisit(cookie, stopId);
  assert.equal(await readTicketStatus(ticketId), 'active');
});

test('after 10 seconds it is too late', async () => {
  const cookie = await staffCookie(SHARMA);
  await waiting('Hari Shrestha', 20);
  const stopId = await startNext(cookie);
  await saveVisit(cookie, stopId);
  moveClockTo(12 * SECOND);
  await expectTooLate(await undoVisit(cookie, stopId), 'The 10 seconds are over.');
});

test('it is too late once the next visit has started', async () => {
  const cookie = await staffCookie(SHARMA);
  await waiting('Hari Shrestha', 20);
  await waiting('Laxmi KC', 10);
  const stopId = await startNext(cookie);
  await saveVisit(cookie, stopId);
  const { current } = await readDoctor(cookie);
  await press(start, cookie, { stopId: current.stopId });
  await expectTooLate(await undoVisit(cookie, stopId), `${current.code} has already started.`);

  await saveVisit(cookie, current.stopId);
  const answer = await undoVisit(cookie, stopId);
  await expectTooLate(answer, 'You have saved another visit since then.');
  assert.equal((await undoVisit(cookie, current.stopId)).status, 200);
});

test('it is too late once the next desk has called the patient', async () => {
  const cookie = await staffCookie(SHARMA);
  const { ticketId } = await waiting('Hari Shrestha', 20);
  const stopId = await startNext(cookie);
  await saveVisit(cookie, stopId, { medicines: ['ORS'] });
  const { station, status } = await readLastStop(ticketId);
  assert.equal(status, 'waiting');
  await press(callNext, await staffCookie(station === 'Window 1' ? '3001' : '3002'));

  const [{ code }] = await query('SELECT code FROM tickets WHERE id = $1', [ticketId]);
  const answer = await undoVisit(cookie, stopId);
  await expectTooLate(answer, `${code} has already been called to ${station}.`);
  assert.equal((await countSaved(ticketId)).medicines, 1);
});

test('it is too late once the patient has a new number', async () => {
  const cookie = await staffCookie(SHARMA);
  await waiting('Hari Shrestha', 20);
  const stopId = await startNext(cookie);
  await saveVisit(cookie, stopId);
  const { body } = await takeNumber(await scannedCookie('9800000002'), 'Hari Shrestha', 'Medicine');
  const answer = await undoVisit(cookie, stopId);
  assert.equal(answer.status, 409);
  assert.match(answer.body.error.message, new RegExp(`has a new number, ${body.code}\\.$`));
});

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

test('undo twice, or for the visit of another doctor, changes nothing', async () => {
  const [sharma, thapa] = [await staffCookie(SHARMA), await staffCookie(THAPA)];
  await waiting('Hari Shrestha', 20);
  const stopId = await startNext(sharma);
  await saveVisit(sharma, stopId);
  assert.equal((await undoVisit(thapa, stopId)).status, 409);
  const answers = await Promise.all([undoVisit(sharma, stopId), undoVisit(sharma, stopId)]);
  assert.deepEqual(answers.map(({ status }) => status).sort(), [200, 409]);
  assert.equal((await undoVisit(sharma, 999_999)).status, 409);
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
