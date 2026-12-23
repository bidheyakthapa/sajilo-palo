import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { POST as back } from '@/app/api/station/back/route';
import { POST as takeBreak } from '@/app/api/station/break/route';
import { POST as callNext } from '@/app/api/station/call-next/route';
import { POST as didNotCome } from '@/app/api/station/did-not-come/route';
import { POST as leave } from '@/app/api/station/leave/route';
import { POST as pause } from '@/app/api/station/pause/route';
import { GET as readTicket } from '@/app/api/ticket/[id]/route';
import { minutesBefore } from '@/db/seed/dates';
import {
  press,
  readCodes,
  readDoctor,
  saveVisit,
  SHARMA,
  startFresh,
  startNext,
  THAPA,
} from '@/tests/integration/doctor';
import { callRoute } from '@/tests/integration/callRoute';
import { putInLine, query, readLastStop } from '@/tests/integration/hospital';
import { moveClockTo, patientCookie, staffCookie } from '@/tests/integration/signIn';
import { NOW, setUpTestDatabase } from '@/tests/integration/testDatabase';

setUpTestDatabase('breaks');
beforeEach(startFresh);

const waiting = (patient, minutes, rest) =>
  putInLine({ patient, at: 'Dr. Sharma', joinedAt: minutesBefore(NOW, minutes), ...rest });

test('a pause shows on both screens, stops calls, and becomes a break when it runs over', async () => {
  const cookie = await staffCookie(SHARMA);
  const { ticketId } = await waiting('Sita Rai', 10);
  const phone = await patientCookie('9800000001');
  const readPhone = async () =>
    (await callRoute(readTicket, { cookie: phone, params: { id: ticketId } })).body.place;

  assert.equal((await readDoctor(cookie)).statusText, null);
  const before = (await readPhone()).waitMinutes;
  await press(pause, cookie);
  assert.equal((await readDoctor(cookie)).statusText, 'paused until 10:46');
  const paused = await readPhone();
  assert.equal(paused.statusText, 'paused until 10:46');
  assert.ok(paused.waitMinutes > before + 4);
  const refused = await press(callNext, cookie);
  assert.equal(refused.body.error.code, 'station_not_open');

  moveClockTo(6);
  assert.equal((await readDoctor(cookie)).statusText, 'on a break');
  assert.equal((await readPhone()).statusText, 'on a break');
  assert.equal((await press(callNext, cookie)).status, 409);
  await press(back, cookie);
  assert.equal((await readDoctor(cookie)).statusText, null);
  assert.equal((await press(callNext, cookie)).body.hasCalled, true);
});

test('during a break the doctor can finish a visit, but nobody is called', async () => {
  const cookie = await staffCookie(SHARMA);
  await waiting('Hari Shrestha', 20);
  const next = await waiting('Gita Basnet', 10);
  const stopId = await startNext(cookie);
  await press(takeBreak, cookie, { kind: 'tea' });
  assert.equal((await readDoctor(cookie)).statusText, 'on a break until 10:56');
  assert.equal((await saveVisit(cookie, stopId)).status, 200);
  assert.equal((await readLastStop(next.ticketId)).status, 'waiting');
  assert.equal((await readDoctor(cookie)).current, null);
});

test('during a break a patient who does not come still loses the turn', async () => {
  const cookie = await staffCookie(SHARMA);
  await waiting('Hari Shrestha', 20);
  await press(callNext, cookie);
  await press(pause, cookie);
  const { stopId } = (await readDoctor(cookie)).current;
  const { status, body } = await press(didNotCome, cookie, { stopId });
  assert.deepEqual([status, body.hasCalled], [200, false]);
});

test('a free doctor takes a walk-in while the other is on a break', async () => {
  const { ticketId } = await waiting('Sita Rai', 10);
  await press(takeBreak, await staffCookie(SHARMA), { kind: 'lunch' });
  await press(callNext, await staffCookie(THAPA));
  assert.equal((await readLastStop(ticketId)).station, 'Dr. Thapa');
});

test('pausing twice, or an unknown break, is refused', async () => {
  const cookie = await staffCookie(SHARMA);
  await press(pause, cookie);
  assert.equal((await press(pause, cookie)).status, 409);
  const { status, body } = await press(takeBreak, cookie, { kind: 'holiday' });
  assert.deepEqual([status, body.error.message], [400, 'Choose which break.']);
});

test('a doctor cannot leave while a patient is there', async () => {
  const cookie = await staffCookie(SHARMA);
  const { ticketId } = await waiting('Hari Shrestha', 20);
  await press(callNext, cookie);
  const [{ code }] = await query('SELECT code FROM tickets WHERE id = $1', [ticketId]);
  const { status, body } = await press(leave, cookie);
  assert.deepEqual([status, body.error.message], [409, `Finish with ${code} first.`]);
});

test('leaving moves walk-ins, bookings and transfers, and nobody who needs this doctor', async () => {
  const cookie = await staffCookie(SHARMA);
  const booking = { kind: 'booking' };
  const movers = [
    await waiting('Hari Shrestha', 30),
    await waiting('Sita Rai', 20),
    await waiting('Bikash Lama', 10, { ticket: booking, dueAt: NOW, canMove: false }),
    await waiting('Ram Thapa', 8, { department: 'Dental', canMove: false }),
  ];
  const followUp = await waiting('Suman Magar', 25, {
    ticket: { kind: 'follow_up' },
    canMove: false,
  });
  assert.equal((await press(leave, cookie)).status, 200);
  for (const { ticketId } of movers) {
    const { station, status } = await readLastStop(ticketId);
    assert.ok(station !== 'Dr. Sharma' && status === 'waiting');
  }
  assert.equal((await readLastStop(followUp.ticketId)).status, 'cancelled');
  assert.deepEqual(await readCodes(cookie), []);
  assert.equal((await readDoctor(cookie)).statusText, 'finished for today');
});

test('a doctor who comes back gets the follow-ups who have not chosen yet', async () => {
  const cookie = await staffCookie(SHARMA);
  const { ticketId } = await waiting('Suman Magar', 25, {
    ticket: { kind: 'follow_up' },
    canMove: false,
  });
  await press(leave, cookie);
  await press(back, cookie);
  const { station, status } = await readLastStop(ticketId);
  assert.deepEqual([station, status], ['Dr. Sharma', 'waiting']);
});

test('a follow-up who had missed a call gets that place back, and keeps the miss', async () => {
  const cookie = await staffCookie(SHARMA);
  const { ticketId, stopId } = await waiting('Suman Magar', 25, {
    ticket: { kind: 'follow_up' },
    canMove: false,
  });
  await waiting('Hari Shrestha', 20);
  await press(callNext, cookie);
  await press(didNotCome, cookie, { stopId });
  await query(`UPDATE stops SET status = 'done' WHERE status = 'called'`);
  const before = await readLastStop(ticketId);
  assert.equal(before.misses, 1);

  await press(leave, cookie);
  await press(back, cookie);
  assert.deepEqual(await readLastStop(ticketId), before);
});

test('a doctor on leave cannot call, but one who left by themselves can come back', async () => {
  const cookie = await staffCookie(SHARMA);
  const { ticketId } = await waiting('Hari Shrestha', 10);
  await query(
    `INSERT INTO leaves (station_id, from_date, to_date)
     SELECT id, '2026-12-22', '2026-12-23' FROM stations WHERE name = 'Dr. Sharma'`,
  );
  assert.equal((await readDoctor(cookie)).isOnLeave, true);
  const { status, body } = await press(callNext, cookie);
  assert.deepEqual(
    [status, body.error.message],
    [409, 'You are on leave today. Ask the admin to remove the leave first.'],
  );
  assert.equal((await readLastStop(ticketId)).status, 'waiting');

  await query(`DELETE FROM leaves WHERE from_date = '2026-12-22'`);
  await press(leave, cookie);
  await press(back, cookie);
  await waiting('Gita Basnet', 5);
  assert.equal((await press(callNext, cookie)).body.hasCalled, true);
});
