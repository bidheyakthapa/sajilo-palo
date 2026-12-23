import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { POST as moveRoute } from '@/app/api/appointments/[id]/move/route';
import { GET as timesRoute } from '@/app/api/appointments/[id]/times/route';
import { callRoute } from '@/tests/integration/callRoute';
import { book, come, pay, payTooLate, startOver } from '@/tests/integration/feeStory';
import { query } from '@/tests/integration/hospital';
import { patientCookie } from '@/tests/integration/signIn';
import { setUpTestDatabase } from '@/tests/integration/testDatabase';

// Hari paid on Tuesday 22 December and no doctor saw him. His last free day is Tuesday the 29th.
// These are the two examples on page 05 of the docs.
setUpTestDatabase('unused_fee_moves');
beforeEach(async () => {
  await startOver();
  await query('DELETE FROM leaves');
});

const SUNDAY = '2026-12-27';
const mustPayOn = async (day) => (await come(day)).mustPay;

/** Hari has a free booking on Sunday, and then nobody of Medicine works that day. */
async function loseSunday() {
  await come(0);
  await pay();
  const { id, feeNote } = await book(SUNDAY);
  assert.equal(feeNote, 'Free with your last ticket');
  await query(
    `INSERT INTO leaves (station_id, from_date, to_date)
     SELECT stations.id, $1, $1 FROM stations JOIN departments ON departments.id = department_id
     WHERE departments.name = 'Medicine'`,
    [SUNDAY],
  );
  const phone = { cookie: await patientCookie('9800000002'), params: { id } };
  const { days } = (await callRoute(timesRoute, phone)).body;
  assert.ok(days.every(({ fee }) => fee === 0));
  const [startsAt] = days.find(({ date }) => date === '2026-12-31').times;
  assert.equal((await callRoute(moveRoute, { ...phone, body: { startsAt } })).status, 200);
}

test('a booking that has to move stays free, even after the last free day', async () => {
  await loseSunday();
  assert.equal(await mustPayOn(9), false); // Thursday 31 December
});

test('until then the fee waits for that booking, so another visit costs a ticket', async () => {
  await loseSunday();
  assert.equal(await mustPayOn(1), true);
});

test('when the waiting visit is missed, the fee is good again until its last free day', async () => {
  await payTooLate(); // his new visit is on Wednesday, and he does not come
  assert.equal(await mustPayOn(6), false); // Monday 28 December
  assert.equal(await mustPayOn(8), true); // Wednesday 30 December
});
