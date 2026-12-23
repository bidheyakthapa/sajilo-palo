import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { GET as readCounter } from '@/app/api/station/counter/route';
import { POST as callNext } from '@/app/api/station/call-next/route';
import { POST as giveMedicine } from '@/app/api/pharmacy/route';
import { POST as seeOtherDoctor } from '@/app/api/ticket/[id]/other-doctor/route';
import { addAfterDoctor, PHARMACY, TODAY } from '@/tests/integration/afterDoctor';
import { callRoute } from '@/tests/integration/callRoute';
import { press } from '@/tests/integration/doctor';
import {
  atReception,
  attachLastReport,
  giveSample,
  markCard,
  missTwice,
  moveToSharma,
  pay,
  putBack,
  readPlace,
  seeSharma,
  sendToSkin,
  startStory,
  takeCardBack,
  waitAtWindow,
  waitForSharma,
} from '@/tests/integration/headStartStory';
import { query } from '@/tests/integration/hospital';
import { moveClockTo, staffCookie } from '@/tests/integration/signIn';
import { setUpTestDatabase } from '@/tests/integration/testDatabase';

/*
 * "Put back" takes away the head start that a patient had. A new report, or being sent on by a
 * doctor after that, gives a new one. A valid card always counts.
 */
setUpTestDatabase('head_start_after_put_back');
beforeEach(() => startStory({ skinFee: 500 }));

const sharmaGoesHome = () =>
  query(`UPDATE stations SET status = 'closed' WHERE name = 'Dr. Sharma'`);
const chooseOtherDoctor = (id) => atReception(seeOtherDoctor, { params: { id }, body: {} });

async function sendToSkinWindow() {
  const ticketId = await waitForSharma();
  await sendToSkin();
  return ticketId;
}

test('sent on with a fee: the place counts from when the doctor sent them', async () => {
  const ticketId = await sendToSkinWindow();
  moveClockTo(5);
  await pay(ticketId);
  assert.deepEqual(await readPlace(ticketId), ['10:21', true]);
});

test('sent on, but put back at the payment window: no head start after paying', async () => {
  const ticketId = await sendToSkinWindow();
  await missTwice(ticketId);
  moveClockTo(30);
  await putBack(ticketId);
  moveClockTo(35);
  await pay(ticketId);
  assert.deepEqual(await readPlace(ticketId), ['11:11', false]);
});

test('the same with a card: only the 20 minutes of the card', async () => {
  const ticketId = await sendToSkinWindow();
  await missTwice(ticketId);
  await markCard();
  moveClockTo(30);
  await putBack(ticketId);
  moveClockTo(35);
  await pay(ticketId);
  assert.deepEqual(await readPlace(ticketId), ['10:51', true]);
  await takeCardBack();
  assert.deepEqual(await readPlace(ticketId), ['11:11', false]);
});

test('put back at the lab: the report that comes later gives a head start', async () => {
  const ticketId = await waitForSharma();
  await seeSharma({ tests: ['Blood count'] });
  await pay(ticketId);
  await missTwice(ticketId);
  moveClockTo(30);
  await putBack(ticketId);
  await giveSample();
  moveClockTo(60);
  await attachLastReport();
  assert.deepEqual(await readPlace(ticketId), ['11:21', true]);
});

for (const wasPutBack of [false, true]) {
  const story = wasPutBack ? 'put back in the morning' : 'never put back';
  test(`the doctor has gone when the report comes, ${story}: a head start`, async () => {
    const ticketId = await waitAtWindow();
    if (wasPutBack) {
      await missTwice(ticketId);
      moveClockTo(5);
      await putBack(ticketId);
    }
    moveClockTo(10);
    await pay(ticketId);
    await moveToSharma(ticketId);
    await seeSharma({ tests: ['Blood count'] });
    await pay(ticketId);
    await giveSample();
    await sharmaGoesHome();
    moveClockTo(60);
    await attachLastReport();
    await chooseOtherDoctor(ticketId);
    assert.deepEqual(await readPlace(ticketId), ['11:21', true]);
  });
}

/** The report comes at 10:46, while Hari waits for his medicine. */
async function getReportAtPharmacy() {
  const { ticketId, orderIds } = await addAfterDoctor({
    patient: 'Hari Shrestha',
    tests: ['Blood count'],
    medicines: ['Paracetamol 500 mg'],
    at: 'Pharmacy 1',
  });
  await query(`UPDATE lab_orders SET status = 'sampled', expected_on = $2 WHERE id = $1`, [
    orderIds[0],
    TODAY,
  ]);
  moveClockTo(5);
  await attachLastReport();
  return ticketId;
}

async function getMedicine() {
  const cookie = await staffCookie(PHARMACY);
  await press(callNext, cookie);
  const { stopId, work } = (await callRoute(readCounter, { cookie })).body.current;
  const medicines = work.medicines.map(({ id }) => ({ id, isTicked: true }));
  assert.equal((await press(giveMedicine, cookie, { stopId, medicines })).status, 200);
}

for (const isDoctorGone of [false, true]) {
  const story = isDoctorGone ? 'another doctor' : 'the same doctor';
  const goToDoctor = async (ticketId) => {
    if (isDoctorGone) await sharmaGoesHome();
    moveClockTo(35);
    await getMedicine();
    if (isDoctorGone) await chooseOtherDoctor(ticketId);
  };

  test(`a report that comes at the pharmacy, then ${story}: the place counts from it`, async () => {
    const ticketId = await getReportAtPharmacy();
    await goToDoctor(ticketId);
    assert.deepEqual(await readPlace(ticketId), ['10:26', true]);
  });

  test(`the same, but put back at the pharmacy, then ${story}: no head start`, async () => {
    const ticketId = await getReportAtPharmacy();
    await missTwice(ticketId, PHARMACY);
    moveClockTo(30);
    await putBack(ticketId);
    await goToDoctor(ticketId);
    assert.deepEqual(await readPlace(ticketId), ['11:11', false]);
  });
}
