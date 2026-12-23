import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { GET as readFreeTime } from '@/app/api/consult/free-time/route';
import { minutesBefore } from '@/db/seed/dates';
import { callRoute } from '@/tests/integration/callRoute';
import { countSaved, saveVisit, SHARMA, startFresh, startNext } from '@/tests/integration/doctor';
import { book, putInLine, query } from '@/tests/integration/hospital';
import { staffCookie } from '@/tests/integration/signIn';
import { NOW, setUpTestDatabase } from '@/tests/integration/testDatabase';

setUpTestDatabase('follow_up');
beforeEach(async () => {
  await startFresh();
  await query(`DELETE FROM appointments WHERE starts_at > $1`, [new Date('2026-12-23')]);
});

const TUESDAY = '2026-12-29';
const at = (clock, date = TUESDAY) => new Date(`${date}T${clock}:00+05:45`);

async function findTime(cookie, from) {
  const { body } = await callRoute(readFreeTime, { cookie, search: `from=${from}` });
  return body.startsAt && new Date(body.startsAt);
}

test('the time shown is the first free one on that day or the next working day', async () => {
  const cookie = await staffCookie(SHARMA);
  assert.deepEqual(await findTime(cookie, TUESDAY), at('10:00'));
  await book({ patient: 'Sita Rai', doctor: 'Dr. Sharma', startsAt: at('10:00') });
  assert.deepEqual(await findTime(cookie, TUESDAY), at('10:15'));
  // Dr. Sharma does not work on Friday 25 or Saturday 26.
  assert.deepEqual(await findTime(cookie, '2026-12-25'), at('10:00', '2026-12-27'));
});

test('the visit is booked at exactly the time that was shown', async () => {
  const cookie = await staffCookie(SHARMA);
  const { ticketId } = await putInLine({ patient: 'Hari Shrestha', at: 'Dr. Sharma' });
  const followUpAt = (await findTime(cookie, TUESDAY)).toISOString();
  await saveVisit(cookie, await startNext(cookie), { followUpAt });
  const [visit] = await query(
    `SELECT appointments.*, follow_up_date FROM appointments
     JOIN consultations ON consultations.id = from_consultation_id WHERE starts_at = $1`,
    [followUpAt],
  );
  assert.deepEqual(
    [visit.kind, visit.status, visit.follow_up_date],
    ['follow_up', 'booked', TUESDAY],
  );
  assert.equal((await countSaved(ticketId)).followUps, 1);
});

test('a time that was taken meanwhile is refused, and nothing is saved', async () => {
  const cookie = await staffCookie(SHARMA);
  const { ticketId } = await putInLine({
    patient: 'Hari Shrestha',
    at: 'Dr. Sharma',
    joinedAt: minutesBefore(NOW, 5),
  });
  const stopId = await startNext(cookie);
  const followUpAt = (await findTime(cookie, TUESDAY)).toISOString();
  await book({ patient: 'Sita Rai', doctor: 'Dr. Sharma', startsAt: at('10:00') });
  const { status, body } = await saveVisit(cookie, stopId, { followUpAt, tests: ['Urine'] });
  assert.deepEqual(
    [status, body.error.message],
    [
      409,
      'Tuesday 29 December, 10:00 was just taken. The first free time is now Tuesday 29 December, 10:15.',
    ],
  );
  const { consultations, tests, due } = await countSaved(ticketId);
  assert.deepEqual([consultations, tests, due], [0, 0, 0]);
});

test('today, and a time that is not on the list, are refused', async () => {
  const cookie = await staffCookie(SHARMA);
  const today = await callRoute(readFreeTime, { cookie, search: 'from=2026-12-22' });
  assert.deepEqual([today.status, today.body.error.message], [400, 'Pick a day after today.']);
  await putInLine({ patient: 'Hari Shrestha', at: 'Dr. Sharma' });
  const stopId = await startNext(cookie);
  for (const time of [at('10:07'), at('18:00'), at('10:00', '2026-12-25')]) {
    const answer = await saveVisit(cookie, stopId, { followUpAt: time.toISOString() });
    assert.equal(answer.status, 409);
  }
});

test('a doctor with no free time can still save without a return visit', async () => {
  const cookie = await staffCookie(SHARMA);
  await query(`UPDATE departments SET daily_limit = 0 WHERE name = 'Medicine'`);
  assert.equal(await findTime(cookie, TUESDAY), null);
  await putInLine({ patient: 'Hari Shrestha', at: 'Dr. Sharma' });
  const stopId = await startNext(cookie);
  const refused = await saveVisit(cookie, stopId, { followUpAt: at('10:00').toISOString() });
  assert.match(refused.body.error.message, /no other free time in the next 60 days\.$/);
  assert.equal((await saveVisit(cookie, stopId)).status, 200);
  await query(`UPDATE departments SET daily_limit = 24 WHERE name = 'Medicine'`);
});

test('a chosen return without a time is refused by the server too, and nothing is saved', async () => {
  const cookie = await staffCookie(SHARMA);
  const { ticketId } = await putInLine({ patient: 'Hari Shrestha', at: 'Dr. Sharma' });
  const stopId = await startNext(cookie);
  const { status, body } = await saveVisit(cookie, stopId, { comeBack: '1 week' });
  assert.equal(status, 400);
  assert.match(body.error.fields.followUpAt, /^There is no time for the next visit yet/);
  assert.equal((await countSaved(ticketId)).consultations, 0);
});
