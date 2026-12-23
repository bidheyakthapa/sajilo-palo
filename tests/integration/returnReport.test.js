import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { POST as callNext } from '@/app/api/station/call-next/route';
import { POST as start } from '@/app/api/station/start/route';
import { openHospital } from '@/lib/services/openHospital';
import {
  press,
  readDoctor,
  saveVisit,
  SHARMA,
  startFresh,
  startNext,
} from '@/tests/integration/doctor';
import { query } from '@/tests/integration/hospital';
import { moveClockTo, staffCookie } from '@/tests/integration/signIn';
import {
  bookReturn,
  comeBack,
  DAY,
  reportOnDay,
  sampleGita,
  sitAtLab,
  startAgain,
} from '@/tests/integration/slowReport';
import { setUpTestDatabase } from '@/tests/integration/testDatabase';

/*
 * Gita's report takes days, so she comes back for it on a new ticket. Her doctor must see the
 * report then, just like the report of someone who waited for it on the same day.
 */
setUpTestDatabase('return_report');

let visit;

beforeEach(async () => {
  await startFresh();
  await startAgain();
  await query(`UPDATE stops SET finished_at = finished_at - interval '60 days'`);
  visit = await sampleGita('2026-12-27');
});

async function goToDay(days) {
  moveClockTo(days * DAY);
  await openHospital();
  await sitAtLab();
  return staffCookie(SHARMA);
}

const describe = ({ visitType, reports }) => [visitType, reports.map(({ name }) => name)];
const BACK = ['Back with a report', ['Blood culture']];

test('the doctor sees the report before and after Start', async () => {
  await goToDay(5);
  await reportOnDay(5, visit.orderId);
  await bookReturn(visit.consultationId, '2026-12-29');
  const cookie = await goToDay(7);
  await comeBack();
  assert.equal((await readDoctor(cookie)).line[0].visitType, 'Back with a report');

  await press(callNext, cookie);
  const { current } = await readDoctor(cookie);
  assert.deepEqual(describe(current), BACK);
  const { result, visitDate } = current.reports[0];
  assert.deepEqual([result, visitDate, current.testCount], ['Clear', '2026-12-22', 1]);
  await press(start, cookie, { stopId: current.stopId });
  assert.deepEqual(describe((await readDoctor(cookie)).current), BACK);
});

test('a report that is still missing is a plain follow-up, and shows once it comes', async () => {
  await bookReturn(visit.consultationId, '2026-12-29');
  let cookie = await goToDay(7);
  await comeBack();
  const stopId = await startNext(cookie);
  assert.deepEqual(describe((await readDoctor(cookie)).current), ['Follow-up', []]);

  // The next visit is booked from this check-up, and the report comes in between.
  await saveVisit(cookie, stopId, { followUpAt: '2027-01-12T04:15:00.000Z' });
  await goToDay(10);
  await reportOnDay(10, visit.orderId);
  cookie = await goToDay(21); // A sign-in lasts one shift.
  await comeBack();
  await startNext(cookie);
  assert.deepEqual(describe((await readDoctor(cookie)).current), BACK);
});

test('a report that a doctor has seen does not show again', async () => {
  await goToDay(5);
  await reportOnDay(5, visit.orderId);
  await bookReturn(visit.consultationId, '2026-12-29');
  let cookie = await goToDay(7);
  await comeBack();
  await saveVisit(cookie, await startNext(cookie));

  // This visit is no longer free, so her fee must cover it.
  await query(`UPDATE payments SET covers_until = '2027-01-31' WHERE reason = 'ticket'`);
  await bookReturn(visit.consultationId, '2027-01-05');
  cookie = await goToDay(14);
  await comeBack();
  await startNext(cookie);
  assert.deepEqual(describe((await readDoctor(cookie)).current), ['Follow-up', []]);
});
