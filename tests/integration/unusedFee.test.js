import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { GET as readTimes } from '@/app/api/appointments/[id]/times/route';
import { GET as readVisit } from '@/app/api/appointments/[id]/route';
import { POST as cancelVisit } from '@/app/api/appointments/[id]/cancel/route';
import { GET as listUpcoming } from '@/app/api/appointments/route';
import { POST as cancelNumber } from '@/app/api/ticket/[id]/cancel/route';
import { callRoute } from '@/tests/integration/callRoute';
import { saveVisit, undoVisit } from '@/tests/integration/doctor';
import {
  beSeen,
  book,
  come,
  goToDay,
  loseDoctor,
  pay,
  payTooLate,
  readBookingPage,
  start,
  startOver,
} from '@/tests/integration/feeStory';
import { book as bookRow, query } from '@/tests/integration/hospital';
import { patientCookie } from '@/tests/integration/signIn';
import { setUpTestDatabase } from '@/tests/integration/testDatabase';

// One fee pays for one first visit. See feeStory.js for who Hari is and what the days are.
setUpTestDatabase('unused_fee');
beforeEach(startOver);

const HARI = '9800000002';
const ON_PHONE = async (id) => ({ cookie: await patientCookie(HARI), params: { id } });
const mustPayOn = async (day, department) => (await come(day, department)).mustPay;

/** Hari pays on day 0, but no doctor sees him. */
async function payAndGoHome() {
  const number = await come(0);
  assert.equal(number.mustPay, true);
  await pay();
  return number;
}

test('paid and not seen: the next visit is free, and the one after it costs a ticket', async () => {
  await payAndGoHome();
  const second = await come(1);
  assert.equal(second.mustPay, false);
  await beSeen(second);
  assert.equal(await mustPayOn(2), true);
});

test('coming again on the day of the visit is free, also when an older fee paid for it', async () => {
  await payAndGoHome();
  await beSeen(await come(1));
  assert.equal(await mustPayOn(1), false);
});

test('the fee is good on its last free day, and not on the day after', async () => {
  await payAndGoHome();
  assert.equal(await mustPayOn(7), false);
  assert.equal(await mustPayOn(8), true);
});

test('"No charge" counts like a paid fee', async () => {
  await come(0);
  await pay('free');
  assert.equal(await mustPayOn(1), false);
});

test('a patient who gives the number back after paying keeps the fee', async () => {
  const { ticketId } = await payAndGoHome();
  const answer = await callRoute(cancelNumber, { ...(await ON_PHONE(ticketId)), body: {} });
  assert.equal(answer.status, 200);
  assert.equal(await mustPayOn(0), false);
});

test('with 0 free days, a patient who was not seen pays again the next day', async () => {
  await query(`UPDATE settings SET value = '0' WHERE key = 'free_follow_up_days'`);
  await payAndGoHome();
  assert.equal(await mustPayOn(1), true);
});

test('undo of the saved visit changes nothing, because the doctor did see the patient', async () => {
  const number = await payAndGoHome();
  const { cookie, stopId } = await start(number);
  await saveVisit(cookie, stopId);
  assert.equal((await undoVisit(cookie, stopId)).status, 200);
  assert.equal(await mustPayOn(1), true);
});

test('a visit in one department uses only the fee of that department', async () => {
  await payAndGoHome();
  const dental = await come(1, 'Dental');
  assert.equal(dental.mustPay, true);
  await pay();
  await beSeen(dental);
  assert.equal(await mustPayOn(2, 'Medicine'), false);
  assert.equal(await mustPayOn(2, 'Dental'), true);
});

test('a visit that waits for another day uses up the fee, so nobody gets two', async () => {
  await payTooLate();
  const [visit] = (await callRoute(listUpcoming, await ON_PHONE())).body;
  assert.equal(visit.feeNote, 'Free with your last ticket');

  assert.equal((await readBookingPage()).feeNote, 'Rs 500, pay when you come');
  assert.equal(await mustPayOn(1), false); // Wednesday, the visit that waited
});

test('while that visit still waits, another one costs a ticket', async () => {
  await payTooLate();
  await query(`UPDATE appointments SET starts_at = starts_at + interval '1 day'`);
  assert.equal(await mustPayOn(1), true);
});

test('when the doctor leaves again, the fee goes on to the next day with the visit', async () => {
  await payTooLate();
  const startsAt = await loseDoctor(await come(1));
  await query(`UPDATE appointments SET starts_at = starts_at + interval '1 day' WHERE starts_at = $1`, [
    startsAt,
  ]);
  assert.equal(await mustPayOn(2), true);
});

test('when that visit is over, follow-ups are free and a new one is not', async () => {
  await payTooLate();
  await beSeen(await come(1));
  assert.equal(await mustPayOn(2), true);
  assert.equal((await readBookingPage()).feeNote, 'Rs 500, pay when you come');
});

test('when that visit is cancelled, the fee is good again', async () => {
  await payTooLate();
  const [{ id }] = (await callRoute(listUpcoming, await ON_PHONE())).body;
  assert.equal((await callRoute(cancelVisit, { ...(await ON_PHONE(id)), body: {} })).status, 200);
  assert.equal((await readBookingPage()).feeNote, 'Free until 29 Dec, then Rs 500');
  assert.equal(await mustPayOn(2), false);
});

test('a booking inside the free days is free before a visit, and costs a ticket after it', async () => {
  await payAndGoHome();
  await goToDay(1);
  const page = await readBookingPage();
  assert.equal(page.feeNote, 'Free until 29 Dec, then Rs 500');
  const fees = new Map(page.days.map(({ date, fee }) => [date, fee]));
  assert.deepEqual([fees.get('2026-12-29'), fees.get('2026-12-30')], [0, 500]);

  const { id, feeNote } = await book('2026-12-27');
  assert.equal(feeNote, 'Free with your last ticket');
  const readNote = async () => (await callRoute(readVisit, await ON_PHONE(id))).body.feeNote;
  assert.equal(await readNote(), 'Free with your last ticket');

  await beSeen(await come(1));
  assert.equal(await readNote(), 'Rs 500, pay when you come');
  assert.equal(await mustPayOn(5), true);
});

test('a page and check-in say the same on every day', async () => {
  for (const isSeen of [false, true]) {
    await startOver();
    const number = await payAndGoHome();
    if (isSeen) await beSeen(number);
    const { days } = await readBookingPage();
    for (const [index, { date, fee }] of days.slice(0, 7).entries()) {
      const day = (new Date(date) - new Date('2026-12-22')) / 86_400_000;
      assert.equal(await mustPayOn(day), fee !== 0, `${date}, day ${index} of the page`);
    }
  }
});

test('a follow-up after the visit is free until the last day, also on a visit that waited', async () => {
  await payTooLate();
  await beSeen(await come(1));
  const { days } = await readFollowUpDays();
  const fees = new Map(days.map(({ date, fee }) => [date, fee]));
  assert.deepEqual([fees.get('2026-12-29'), fees.get('2026-12-31')], [0, 500]);
});

/** The page that moves a follow-up of Hari with Dr. Thapa, with the price of each day. */
async function readFollowUpDays() {
  const startsAt = new Date('2026-12-28T11:00:00+05:45');
  const visit = { patient: 'Hari Shrestha', doctor: 'Dr. Thapa', startsAt };
  const { id } = await bookRow({ ...visit, kind: 'follow_up' });
  return (await callRoute(readTimes, await ON_PHONE(id))).body;
}
