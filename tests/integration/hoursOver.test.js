import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { POST as callNext } from '@/app/api/station/call-next/route';
import { POST as startVisit } from '@/app/api/station/start/route';
import { POST as didNotCome } from '@/app/api/station/did-not-come/route';
import { GET as readTicket } from '@/app/api/ticket/[id]/route';
import { minutesBefore } from '@/db/seed/dates';
import { press, readDoctor, saveVisit, SHARMA, startFresh, startNext } from '@/tests/integration/doctor';
import { callRoute } from '@/tests/integration/callRoute';
import { putInLine, query, readLastStop } from '@/tests/integration/hospital';
import { moveClockTo, patientCookie, staffCookie } from '@/tests/integration/signIn';
import { NOW, setUpTestDatabase } from '@/tests/integration/testDatabase';

// Dr. Sharma's day ends at 2:00. When it is over they finish their own line, and Save gives them
// nobody else. Otherwise they could never go home while others wait.
setUpTestDatabase('hours_over');

const MINUTES_TO_TWO = 199; // from 10:41
/** Puts someone in a doctor's line. With no `doctor`, they wait until any doctor takes them. */
async function waitFor(doctor, patient, minutes) {
  const at = doctor ?? 'Dr. Sharma';
  const visit = await putInLine({ patient, at, joinedAt: minutesBefore(NOW, minutes) });
  if (!doctor) await query('UPDATE stops SET station_id = NULL WHERE id = $1', [visit.stopId]);
  return visit;
}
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
  const { current, line, isDayOver } = await readDoctor(sharma);
  assert.deepEqual([current, line, isDayOver], [null, [], true]);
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
  // Sita still waits for this doctor, so the day is not over yet.
  assert.equal((await readDoctor(sharma)).isDayOver, false);
});

test('someone who waits with no doctor is not given to a doctor who may go home', async () => {
  const stopId = await workPastTwo();
  await query(`UPDATE stops SET station_id = NULL WHERE status = 'waiting'`);
  moveClockTo(MINUTES_TO_TWO + 5);
  await saveVisit(sharma, stopId);
  const { current, line, isDayOver } = await readDoctor(sharma);
  assert.deepEqual([current, line.length, isDayOver], [null, 2, true]);
});

test('when the last doctor may go home, who waits is asked, and can still be called', async () => {
  const stopId = await workPastTwo();
  const { ticketId } = await waitFor(null, 'Sita Rai', 10);
  await query(`UPDATE stations SET status = 'closed' WHERE name IN ('Dr. Karki', 'Dr. Thapa')`);
  await query(`UPDATE stops SET status = 'cancelled' WHERE status = 'waiting' AND station_id IS NOT NULL`);
  const phone = await patientCookie('9800000001');
  const readChoice = async () =>
    (await callRoute(readTicket, { cookie: phone, params: { id: ticketId } })).body.choice;

  moveClockTo(MINUTES_TO_TWO + 5);
  assert.equal(await readChoice(), null, 'Dr. Sharma is still with Hari');
  await saveVisit(sharma, stopId);
  const { isDayOver, hasOtherDoctor, line } = await readDoctor(sharma);
  assert.deepEqual([isDayOver, hasOtherDoctor, line.length], [true, false, 1]);
  assert.equal((await readChoice()).isWaiting, true);

  assert.deepEqual((await press(callNext, sharma)).body, { hasCalled: true });
  assert.equal(await readChoice(), null);
  assert.equal((await readDoctor(sharma)).current.name, 'Sita Rai');
});

test('the screen knows whose report comes today, and whose takes days', async () => {
  const stopId = await workPastTwo();
  await saveVisit(sharma, stopId, { tests: ['Blood count'] });
  const { stopId: next } = (await readDoctor(sharma)).current;
  await press(startVisit, sharma, { stopId: next });
  await saveVisit(sharma, next, { tests: ['Blood culture'] });
  const { waitingForReport } = await readDoctor(sharma);
  assert.deepEqual(
    waitingForReport.map(({ name, comesBackToday }) => [name, comesBackToday]),
    [['Hari Shrestha', true], ['Gita Basnet', false]],
  );
});

test('a doctor who stays on purpose can still press Call next and help', async () => {
  const stopId = await workPastTwo();
  moveClockTo(MINUTES_TO_TWO + 5);
  await saveVisit(sharma, stopId);
  assert.deepEqual((await press(callNext, sharma)).body, { hasCalled: true });
  assert.equal((await readDoctor(sharma)).current.name, 'Gita Basnet');
});
