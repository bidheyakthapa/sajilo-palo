import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { POST as leaveForToday } from '@/app/api/station/leave/route';
import { POST as anotherDay } from '@/app/api/ticket/[id]/another-day/route';
import { GET as readTicket } from '@/app/api/ticket/[id]/route';
import { adminCookie, agree, readDoctor, saveDoctor } from '@/tests/integration/admin/adminHelpers';
import { callRoute } from '@/tests/integration/callRoute';
import { press, SHARMA, startFresh } from '@/tests/integration/doctor';
import { putInLine, query, readLastStop } from '@/tests/integration/hospital';
import { moveClockTo, patientCookie, staffCookie } from '@/tests/integration/signIn';
import { setUpTestDatabase } from '@/tests/integration/testDatabase';

// Hari waits for Dr. Sharma, his own doctor, on Tuesday 22 December at 10:41. Then the admin
// changes something about Dr. Sharma, who works on Sunday, Tuesday and Thursday.
setUpTestDatabase('back_today');
const TUESDAY = 2;
let admin;
let plan;
let ticketId;

beforeEach(async () => {
  await startFresh();
  admin = await adminCookie();
  plan ??= await readDoctor(admin, 'Dr. Sharma');
  await save(plan.days);
  await query(`UPDATE stations SET status = 'open' WHERE name LIKE 'Dr.%'`);
  await query(`UPDATE appointments SET status = 'cancelled'`);
  const visit = { patient: 'Hari Shrestha', at: 'Dr. Sharma', canMove: false };
  ({ ticketId } = await putInLine({ ...visit, ticket: { kind: 'follow_up' } }));
});

const save = (days) => agree((more) => saveDoctor(admin, 'Dr. Sharma', { days, ...more }));
const withoutToday = () => plan.days.filter(({ weekday }) => weekday !== TUESDAY);
const onPhone = async (route, body) =>
  callRoute(route, { cookie: await patientCookie('9800000002'), params: { id: ticketId }, body });
const readChoice = async () => (await onPhone(readTicket)).body.choice;
const isInLine = async () => {
  const { status, station } = await readLastStop(ticketId);
  return status === 'waiting' && station === 'Dr. Sharma';
};

test('today is taken away and given back: the follow-up has the same place again', async () => {
  const { id, sort_time: place } = await readLastStop(ticketId);
  await save(withoutToday());
  assert.equal(await isInLine(), false);
  assert.equal((await readChoice()).doctorName, 'Dr. Sharma');

  await save(plan.days);
  assert.equal(await isInLine(), true);
  const stop = await readLastStop(ticketId);
  assert.deepEqual([stop.id, stop.sort_time], [id, place]);
  assert.equal(await readChoice(), null);
});

test('whoever chose another day meanwhile keeps it', async () => {
  await save(withoutToday());
  const { nextFreeTime: startsAt } = await readChoice();
  assert.equal((await onPhone(anotherDay, { startsAt })).status, 200);
  await save(plan.days);
  assert.equal(await isInLine(), false);
  assert.equal((await query(`SELECT id FROM appointments WHERE status = 'booked'`)).length, 1);
});

test('a doctor who left for today must press "I am back", whatever the admin saves', async () => {
  await press(leaveForToday, await staffCookie(SHARMA));
  await save(withoutToday());
  await save(plan.days);
  assert.equal(await isInLine(), false);
});

test('longer hours in the afternoon bring the follow-up back too', async () => {
  const untilEleven = plan.days.map((day) =>
    day.weekday === TUESDAY ? { ...day, endsAt: '11:00' } : day,
  );
  await save(withoutToday());
  await save(untilEleven);
  assert.equal(await isInLine(), true);

  await save(withoutToday());
  moveClockTo(30); // 11:11
  await save(untilEleven);
  assert.equal(await isInLine(), false);
  await save(plan.days);
  assert.equal(await isInLine(), true);
});
