import assert from 'node:assert/strict';
import { POST as settle } from '@/app/api/payment/route';
import { DELETE as takeCardBackRoute, POST as markCardRoute } from '@/app/api/reception/card/route';
import { POST as putBackRoute } from '@/app/api/reception/tickets/[id]/put-back/route';
import { POST as callNext } from '@/app/api/station/call-next/route';
import { POST as didNotCome } from '@/app/api/station/did-not-come/route';
import { minutesBefore } from '@/db/seed/dates';
import { formatTime } from '@/lib/time/clock';
import { attachReport, LAB, sampleNext, TODAY } from '@/tests/integration/afterDoctor';
import { callRoute } from '@/tests/integration/callRoute';
import { press, saveVisit, SHARMA, startFresh, startNext } from '@/tests/integration/doctor';
import { idOf, putInLine, query, readLastStop } from '@/tests/integration/hospital';
import { staffCookie } from '@/tests/integration/signIn';
import { NOW } from '@/tests/integration/testDatabase';

/*
 * The steps of the stories about the head start and "Put back". Hari is the patient, and every
 * step goes through the real routes. Each story begins at 10:41.
 */
const HARI = 'Hari Shrestha';
const RECEPTION = '2001';
const DESK_STAFF = { 'Window 1': '3001', 'Window 2': '3002', 'Lab 1': LAB };

/** Nobody has a card, and Skin costs `skinFee` for someone whom a doctor sends there. */
export async function startStory({ skinFee = 0 } = {}) {
  await startFresh();
  await query('UPDATE priorities SET removed_at = now() WHERE removed_at IS NULL');
  await query(`UPDATE departments SET ticket_fee = $1 WHERE name = 'Skin'`, [skinFee]);
  await query(`DELETE FROM payments WHERE reason = 'ticket'`);
}

/** Hari's place now, such as ['10:21', true]. The second one is the head start. */
export async function readPlace(ticketId) {
  const { sort_time: sortTime, has_head_start: hasHeadStart } = await readLastStop(ticketId);
  return [formatTime(sortTime), hasHeadStart];
}

export async function markCard() {
  await atReception(markCardRoute, { body: { patientId: await idOf('patients', HARI) } });
}

export async function takeCardBack() {
  const body = { patientId: await idOf('patients', HARI) };
  await atReception(takeCardBackRoute, { method: 'DELETE', body });
}

export async function putBack(ticketId) {
  await atReception(putBackRoute, { params: { id: ticketId }, body: {} });
}

export async function atReception(route, options) {
  const answer = await callRoute(route, { cookie: await staffCookie(RECEPTION), ...options });
  assert.equal(answer.status, 200);
}

/** Hari does not come when he is called, twice. */
export async function missTwice(ticketId, staffNo) {
  const { id: stopId, station } = await readLastStop(ticketId);
  const cookie = await staffCookie(staffNo ?? DESK_STAFF[station]);
  for (const miss of ['first', 'second']) {
    await press(callNext, cookie);
    assert.equal((await press(didNotCome, cookie, { stopId })).status, 200, `the ${miss} miss`);
  }
}

export async function pay(ticketId) {
  const { id: stopId, station } = await readLastStop(ticketId);
  const clerk = await staffCookie(DESK_STAFF[station]);
  await press(callNext, clerk);
  assert.equal((await press(settle, clerk, { stopId, status: 'paid' })).status, 200);
}

/** Hari waits for Dr. Sharma since 10:11, as a walk-in. */
export async function waitForSharma() {
  const joinedAt = minutesBefore(NOW, 30);
  return (await putInLine({ patient: HARI, at: 'Dr. Sharma', joinedAt })).ticketId;
}

/** Hari is at Window 1 and has not paid the ticket yet. */
export async function waitAtWindow() {
  return (await putInLine({ patient: HARI, at: 'Window 1', fee: 'due' })).ticketId;
}

/** Whoever was chosen after paying, these stories go on with Dr. Sharma. */
export async function moveToSharma(ticketId) {
  await query(`UPDATE stops SET station_id = $2 WHERE ticket_id = $1 AND status = 'waiting'`, [
    ticketId,
    await idOf('stations', 'Dr. Sharma'),
  ]);
}

/** Dr. Sharma sees Hari and saves `visit`, as in saveVisit. */
export async function seeSharma(visit) {
  const sharma = await staffCookie(SHARMA);
  assert.equal((await saveVisit(sharma, await startNext(sharma), visit)).status, 200);
}

export async function sendToSkin() {
  await seeSharma({ sendToId: await idOf('departments', 'Skin') });
}

/** After a visit that asked for a test: he pays, and the lab takes the sample. */
export async function giveSample() {
  assert.equal((await sampleNext(await staffCookie(LAB), [TODAY])).status, 200);
}

/** The lab attaches the last report. */
export async function attachLastReport() {
  const [{ id: orderId }] = await query('SELECT max(id) AS id FROM lab_orders');
  const answer = await attachReport(await staffCookie(LAB), { orderId, result: 'Normal' });
  assert.equal(answer.status, 200);
}

/** The whole way from Dr. Sharma through the lab and back to her line. */
export async function goToLabAndBack(ticketId) {
  await seeSharma({ tests: ['Blood count'] });
  await pay(ticketId);
  await giveSample();
  await attachLastReport();
}
