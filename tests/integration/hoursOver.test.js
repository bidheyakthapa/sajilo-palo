import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { POST as callNext } from '@/app/api/station/call-next/route';
import { POST as didNotCome } from '@/app/api/station/did-not-come/route';
import { minutesBefore } from '@/db/seed/dates';
import { press, readDoctor, saveVisit, SHARMA, startFresh, startNext } from '@/tests/integration/doctor';
import { putInLine, query, readLastStop } from '@/tests/integration/hospital';
import { moveClockTo, staffCookie } from '@/tests/integration/signIn';
import { NOW, setUpTestDatabase } from '@/tests/integration/testDatabase';

// Dr. Sharma's day ends at 2:00. When it is over they finish their own line, and Save gives them
// nobody else. Otherwise they could never go home while others wait.
setUpTestDatabase('hours_over');

const MINUTES_TO_TWO = 199; // from 10:41
const waitFor = (doctor, patient, minutes) =>
  putInLine({ patient, at: doctor, joinedAt: minutesBefore(NOW, minutes) });
let sharma;

beforeEach(async () => {
  await startFresh();
  await query('DELETE FROM breaks');
  sharma = await staffCookie(SHARMA);
});

/** Dr. Sharma is with Hari when the day ends. Two walk-ins wait for Dr. Thapa. */
async function workPastTwo() {
  await waitFor('Dr. Sharma', 'Hari Shrestha', 40);
  const stopId = await startNext(sharma);
  await waitFor('Dr. Thapa', 'Gita Basnet', 30);
  await waitFor('Dr. Thapa', 'Laxmi KC', 20);
  return stopId;
}

test('until the last minute, Save gives a doctor with an empty line someone from another one', async () => {
  const stopId = await workPastTwo();
  moveClockTo(MINUTES_TO_TWO - 1);
  assert.equal((await saveVisit(sharma, stopId)).status, 200);
  const { current, isPastHours } = await readDoctor(sharma);
  assert.deepEqual([current.name, isPastHours], ['Gita Basnet', false]);
});

test('after the end of the day, Save calls nobody when the own line is empty', async () => {
  const stopId = await workPastTwo();
  moveClockTo(MINUTES_TO_TWO);
  assert.equal((await saveVisit(sharma, stopId)).status, 200);
  const { current, line, isPastHours } = await readDoctor(sharma);
  assert.deepEqual([current, line, isPastHours], [null, [], true]);
});

test('one patient who still waits for this doctor is called, and then nobody', async () => {
  const stopId = await workPastTwo();
  const sita = await waitFor('Dr. Sharma', 'Sita Rai', 10);
  moveClockTo(MINUTES_TO_TWO + 5);
  await saveVisit(sharma, stopId);
  assert.equal((await readDoctor(sharma)).current.name, 'Sita Rai');

  await query(`UPDATE stops SET status = 'serving', started_at = called_at WHERE id = $1`, [sita.stopId]);
  await saveVisit(sharma, sita.stopId);
  assert.equal((await readDoctor(sharma)).current, null);
});

test('after "Did not come", nobody from another line is called either', async () => {
  await workPastTwo();
  await query(`UPDATE stops SET status = 'cancelled' WHERE status = 'serving'`);
  const sita = await waitFor('Dr. Sharma', 'Sita Rai', 10);
  moveClockTo(MINUTES_TO_TWO + 5);
  await press(callNext, sharma);
  const { body } = await press(didNotCome, sharma, { stopId: sita.stopId });
  assert.deepEqual(body, { hasCalled: false });
  assert.equal((await readLastStop(sita.ticketId)).status, 'waiting');
});

test('someone who waits with no doctor is not given to a doctor who may go home', async () => {
  const stopId = await workPastTwo();
  await query(`UPDATE stops SET station_id = NULL WHERE status = 'waiting'`);
  moveClockTo(MINUTES_TO_TWO + 5);
  await saveVisit(sharma, stopId);
  assert.equal((await readDoctor(sharma)).current, null);
});

test('a doctor who stays on purpose can still press Call next and help', async () => {
  const stopId = await workPastTwo();
  moveClockTo(MINUTES_TO_TWO + 5);
  await saveVisit(sharma, stopId);
  assert.deepEqual((await press(callNext, sharma)).body, { hasCalled: true });
  assert.equal((await readDoctor(sharma)).current.name, 'Gita Basnet');
});
