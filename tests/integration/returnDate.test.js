import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { GET as listUpcoming } from '@/app/api/appointments/route';
import { GET as readFreeTime } from '@/app/api/consult/free-time/route';
import { GET as readSummary } from '@/app/api/visits/[id]/route';
import { callRoute } from '@/tests/integration/callRoute';
import { countSaved, KARKI, saveVisit, startFresh, startNext } from '@/tests/integration/doctor';
import { book, putInLine, query } from '@/tests/integration/hospital';
import { moveClockTo, patientCookie, staffCookie } from '@/tests/integration/signIn';
import { setUpTestDatabase } from '@/tests/integration/testDatabase';

// Today is Tuesday 22 December 2026, so the last day is Wednesday 22 December 2027. Dr. Karki
// works on every date in this file.
setUpTestDatabase('return_date');
const HARI = '9800000002';
const LAST_DAY = '2027-12-22';
const DAY_AFTER = '2027-12-23';
const TOO_FAR = 'Pick a day within one year.';
const at = (date, clock = '10:00') => new Date(`${date}T${clock}:00+05:45`);

beforeEach(async () => {
  await startFresh();
  await query(`DELETE FROM appointments WHERE starts_at > $1`, [new Date('2026-12-23')]);
});

async function seeHari() {
  const cookie = await staffCookie(KARKI);
  const { ticketId } = await putInLine({ patient: 'Hari Shrestha', at: 'Dr. Karki' });
  return { cookie, ticketId, stopId: await startNext(cookie) };
}

const search = (cookie, date) => callRoute(readFreeTime, { cookie, search: `from=${date}` });

test('365 days ahead can be found and saved', async () => {
  const { cookie, stopId, ticketId } = await seeHari();
  const { body } = await search(cookie, LAST_DAY);
  assert.deepEqual(new Date(body.startsAt), at(LAST_DAY));
  assert.equal((await saveVisit(cookie, stopId, { followUpAt: body.startsAt })).status, 200);
  assert.equal((await countSaved(ticketId)).followUps, 1);
});

test('366 days ahead is refused by the search', async () => {
  const { cookie } = await seeHari();
  for (const date of [DAY_AFTER, '2126-01-07']) {
    const { status, body } = await search(cookie, date);
    assert.deepEqual([status, body.error.message], [400, TOO_FAR]);
  }
});

test('a request that skips the page is refused, and nothing is saved', async () => {
  const { cookie, stopId, ticketId } = await seeHari();
  for (const date of [DAY_AFTER, '2126-01-07']) {
    const followUpAt = at(date).toISOString();
    const { status, body } = await saveVisit(cookie, stopId, { followUpAt, tests: ['Urine'] });
    assert.deepEqual([status, body.error.fields.followUpAt], [400, TOO_FAR]);
  }
  const { consultations, tests, followUps } = await countSaved(ticketId);
  assert.deepEqual([consultations, tests, followUps], [0, 0, 0]);
});

test('when the last day is off, the search does not go on to a later day', async () => {
  await query(
    `INSERT INTO leaves (station_id, from_date, to_date)
     SELECT id, $1, $1 FROM stations WHERE name = 'Dr. Karki'`,
    [LAST_DAY],
  );
  const { cookie } = await seeHari();
  const { status, body } = await search(cookie, LAST_DAY);
  await query('DELETE FROM leaves WHERE from_date = $1', [LAST_DAY]);
  assert.deepEqual([status, body.startsAt], [200, null]);
});

test('the message about a taken time shows the year too', async () => {
  const { cookie, stopId } = await seeHari();
  await book({ patient: 'Sita Rai', doctor: 'Dr. Karki', startsAt: at(LAST_DAY) });
  const { body } = await saveVisit(cookie, stopId, { followUpAt: at(LAST_DAY).toISOString() });
  assert.equal(
    body.error.message,
    'Wednesday 22 December 2027, 10:00 was just taken. The first free time is now Wednesday 22 December 2027, 10:15.',
  );
});

test('the phone and the summary get the year, but not for next month', async () => {
  for (const [date, note] of Object.entries({ '2027-01-07': '', '2027-12-17': ' 2027' })) {
    await startFresh();
    await query(`DELETE FROM appointments WHERE starts_at > $1`, [new Date('2026-12-23')]);
    const { cookie, stopId, ticketId } = await seeHari();
    const followUpAt = at(date).toISOString();
    assert.equal((await saveVisit(cookie, stopId, { followUpAt })).status, 200);

    moveClockTo(1); // the doctor cannot take it back any more
    const phone = await patientCookie(HARI);
    const upcoming = (await callRoute(listUpcoming, { cookie: phone })).body;
    assert.equal(upcoming.find((visit) => visit.startsAt === followUpAt).yearNote, note);
    const summary = await callRoute(readSummary, { cookie: phone, params: { id: ticketId } });
    assert.equal(summary.body.nextVisit.yearNote, note);
  }
});
