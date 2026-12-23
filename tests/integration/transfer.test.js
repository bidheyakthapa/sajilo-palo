import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { GET as listDepartments } from '@/app/api/consult/departments/route';
import { POST as settle } from '@/app/api/payment/route';
import { POST as callNext } from '@/app/api/station/call-next/route';
import { minutesBefore } from '@/db/seed/dates';
import { callRoute } from '@/tests/integration/callRoute';
import {
  countSaved,
  press,
  readDoctor,
  saveVisit,
  SHARMA,
  startFresh,
  startNext,
  undoVisit,
} from '@/tests/integration/doctor';
import {
  idOf,
  putInLine,
  query,
  readLastStop,
  readTicketStatus,
} from '@/tests/integration/hospital';
import { moveClockTo, staffCookie } from '@/tests/integration/signIn';
import { NOW, setUpTestDatabase } from '@/tests/integration/testDatabase';

setUpTestDatabase('transfer');
beforeEach(async () => {
  await startFresh();
  await query(`DELETE FROM payments WHERE reason = 'ticket'`);
  await query(`UPDATE departments SET ticket_fee = 500 WHERE name = 'Skin'`);
});

async function startHari(cookie) {
  const { ticketId } = await putInLine({
    patient: 'Hari Shrestha',
    at: 'Dr. Sharma',
    joinedAt: minutesBefore(NOW, 20),
  });
  return { ticketId, stopId: await startNext(cookie) };
}

test('with a fee, the patient pays first, and the place counts from when they were sent', async () => {
  const cookie = await staffCookie(SHARMA);
  const { ticketId, stopId } = await startHari(cookie);
  const sendToId = await idOf('departments', 'Skin');
  assert.equal((await saveVisit(cookie, stopId, { sendToId })).status, 200);
  const paying = await readLastStop(ticketId);
  assert.equal(paying.department, 'Payment');

  const clerk = await staffCookie(paying.station === 'Window 1' ? '3001' : '3002');
  moveClockTo(5);
  await press(callNext, clerk);
  await press(settle, clerk, { stopId: paying.id, status: 'paid' });
  const stop = await readLastStop(ticketId);
  assert.deepEqual(
    [stop.department, stop.station, stop.has_head_start],
    ['Skin', 'Dr. Shah', true],
  );
  assert.deepEqual(stop.sort_time, minutesBefore(paying.joined_at, 20));
  assert.equal(await readTicketStatus(ticketId), 'active');
});

test('with no fee, the patient joins the other doctor at once', async () => {
  await query(`UPDATE departments SET ticket_fee = 0 WHERE name = 'Skin'`);
  const cookie = await staffCookie(SHARMA);
  const { ticketId, stopId } = await startHari(cookie);
  await saveVisit(cookie, stopId, { sendToId: await idOf('departments', 'Skin') });
  const stop = await readLastStop(ticketId);
  assert.deepEqual([stop.department, stop.has_head_start], ['Skin', true]);
  assert.equal((await countSaved(ticketId)).due, 0);
});

test('undo takes a transfer back', async () => {
  const cookie = await staffCookie(SHARMA);
  const { ticketId, stopId } = await startHari(cookie);
  const before = await countSaved(ticketId);
  await saveVisit(cookie, stopId, { sendToId: await idOf('departments', 'Skin') });
  assert.equal((await undoVisit(cookie, stopId)).status, 200);
  assert.deepEqual(await countSaved(ticketId), before);
  assert.equal((await readLastStop(ticketId)).status, 'serving');
});

test('the list says who must pay and where nobody can go', async () => {
  const cookie = await staffCookie(SHARMA);
  await query(`UPDATE stations SET status = 'closed' WHERE name = 'Dr. Lama'`);
  await putInLine({
    patient: 'Hari Shrestha',
    department: 'Dental',
    at: 'Dr. Joshi',
    ticket: { number: 77 },
  });
  const { stopId } = await startHari(cookie);
  const { body } = await callRoute(listDepartments, { cookie, search: `stopId=${stopId}` });
  const byName = Object.fromEntries(body.map((choice) => [choice.name, choice]));
  assert.equal(byName.Medicine, undefined);
  assert.deepEqual([byName.Skin.needsFee, byName.Skin.problem], [true, null]);
  assert.equal(byName.Eye.problem, 'No eye doctor is here any more today.');
  assert.equal(byName.Dental.problem, 'Hari already has number D77 in Dental.');

  const refused = await saveVisit(cookie, stopId, { sendToId: byName.Dental.id });
  assert.deepEqual([refused.status, refused.body.error.message], [409, byName.Dental.problem]);
  assert.equal(
    (
      await readLastStop(
        (await query('SELECT ticket_id FROM stops WHERE id = $1', [stopId]))[0].ticket_id,
      )
    ).status,
    'serving',
  );
});

test('tests come before a transfer, and nobody is sent to their own department', async () => {
  const cookie = await staffCookie(SHARMA);
  const { stopId } = await startHari(cookie);
  const skin = await idOf('departments', 'Skin');
  const both = await saveVisit(cookie, stopId, { sendToId: skin, tests: ['Urine'] });
  assert.equal(both.status, 400);
  assert.ok(both.body.error.fields.sendToId);
  for (const name of ['Medicine', 'Lab']) {
    const answer = await saveVisit(cookie, stopId, { sendToId: await idOf('departments', name) });
    assert.deepEqual([answer.status, answer.body.error.code], [409, 'cannot_send']);
  }
});

test('someone who is sent to Skin and back is not called "back with a report"', async () => {
  const cookie = await staffCookie(SHARMA);
  await query(`UPDATE departments SET ticket_fee = 0 WHERE name = 'Skin'`);
  const { stopId } = await startHari(cookie);
  await saveVisit(cookie, stopId, { sendToId: await idOf('departments', 'Skin') });
  const skinDoctor = await staffCookie('1009');
  const skinStopId = await startNext(skinDoctor);
  assert.equal((await readDoctor(skinDoctor)).current.visitType, 'Sent from Medicine');
  await query(`UPDATE stations SET status = 'closed' WHERE name IN ('Dr. Thapa', 'Dr. Karki')`);
  await saveVisit(skinDoctor, skinStopId, { sendToId: await idOf('departments', 'Medicine') });
  await startNext(cookie);
  assert.equal((await readDoctor(cookie)).current.visitType, 'Sent from Skin');
});

test('an unknown department and a NUL character get a plain answer', async () => {
  const cookie = await staffCookie(SHARMA);
  const { ticketId, stopId } = await startHari(cookie);
  const unknown = await saveVisit(cookie, stopId, { sendToId: 999_999 });
  assert.deepEqual(
    [unknown.status, unknown.body.error.message],
    [409, 'Choose another department.'],
  );
  const notes = { privateNotes: 'Cough\u0000\nfor 2 weeks', patientSummary: '\u0000' };
  assert.equal((await saveVisit(cookie, stopId, notes)).status, 200);
  const [saved] = await query(
    `SELECT private_notes, patient_summary FROM consultations
     JOIN stops ON stops.id = stop_id WHERE ticket_id = $1`,
    [ticketId],
  );
  assert.deepEqual(saved, { private_notes: 'Cough\nfor 2 weeks', patient_summary: '' });
});
