import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { SHARMA } from '@/tests/integration/doctor';
import {
  goToLabAndBack,
  markCard,
  missTwice,
  moveToSharma,
  pay,
  putBack,
  readPlace,
  sendToSkin,
  startStory,
  takeCardBack,
  waitAtWindow,
  waitForSharma,
} from '@/tests/integration/headStartStory';
import { moveClockTo } from '@/tests/integration/signIn';
import { setUpTestDatabase } from '@/tests/integration/testDatabase';

/* Reception marks a card by mistake and takes it back. Nobody may keep 20 minutes from it. */
setUpTestDatabase('head_start_card');
beforeEach(() => startStory());

const DR_SHAH = '1009';
const patients = [
  { name: 'a walk-in', doctor: SHARMA, arrive: waitForSharma },
  { name: 'a lab return', doctor: SHARMA, arrive: comeBackFromLab, hasOwnHeadStart: true },
  { name: 'a transfer', doctor: DR_SHAH, arrive: comeToSkin, hasOwnHeadStart: true },
];

async function comeBackFromLab() {
  const ticketId = await waitForSharma();
  await goToLabAndBack(ticketId);
  return ticketId;
}

async function comeToSkin() {
  const ticketId = await waitForSharma();
  await sendToSkin();
  return ticketId;
}

for (const { name, doctor, arrive, hasOwnHeadStart } of patients) {
  test(`${name}: a card after "Put back" can be taken back`, async () => {
    const ticketId = await arrive();
    await missTwice(ticketId, doctor);
    moveClockTo(30);
    await putBack(ticketId);
    assert.deepEqual(await readPlace(ticketId), ['11:11', false]);
    await markCard();
    assert.deepEqual(await readPlace(ticketId), ['10:51', true]);
    await takeCardBack();
    assert.deepEqual(await readPlace(ticketId), ['11:11', false]);
  });

  test(`${name}: a card from before the missed calls can be taken back`, async () => {
    const ticketId = await arrive();
    await markCard();
    await missTwice(ticketId, doctor);
    moveClockTo(30);
    await putBack(ticketId);
    assert.deepEqual(await readPlace(ticketId), ['10:51', true]);
    await takeCardBack();
    assert.deepEqual(await readPlace(ticketId), ['11:11', false]);
  });

  if (!hasOwnHeadStart) continue;
  test(`${name}: without a missed call, the own head start stays`, async () => {
    const ticketId = await arrive();
    await markCard();
    await takeCardBack();
    assert.deepEqual(await readPlace(ticketId), ['10:21', true]);
  });
}

test('a report after "Put back" gives a head start that a card does not take away', async () => {
  const ticketId = await waitAtWindow();
  await missTwice(ticketId);
  await putBack(ticketId);
  moveClockTo(5);
  await pay(ticketId);
  await moveToSharma(ticketId);
  await goToLabAndBack(ticketId);
  await markCard();
  await takeCardBack();
  assert.deepEqual(await readPlace(ticketId), ['10:26', true]);
});
