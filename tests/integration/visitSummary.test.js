import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { GET as readTicket } from '@/app/api/ticket/[id]/route';
import { GET as readVisit } from '@/app/api/visits/[id]/route';
import { timeInNepal } from '@/db/seed/dates';
import { addFinishedVisit } from '@/db/seed/tickets';
import { getPool } from '@/lib/db/pool';
import { now } from '@/lib/time/clock';
import { addAfterDoctor, addMedicine, LAB, sampleNext, TODAY } from '@/tests/integration/afterDoctor';
import { callRoute } from '@/tests/integration/callRoute';
import { book, query, sendEveryoneHome } from '@/tests/integration/hospital';
import { moveClockTo, patientCookie, staffCookie } from '@/tests/integration/signIn';
import { NOW, setUpTestDatabase } from '@/tests/integration/testDatabase';

setUpTestDatabase('visit_summary');
let sita;
beforeEach(async () => {
  moveClockTo(0);
  await sendEveryoneHome();
  sita = await patientCookie('9800000001');
});

const SITA = { patient: 'Sita Rai' };
const visit = (cookie, id) => callRoute(readVisit, { cookie, params: { id } });
const ticket = (id) => callRoute(readTicket, { cookie: sita, params: { id } });

test('the summary has the advice, medicine, report and next visit, and never the private notes', async () => {
  const { ticketId, consultationId } = await addAfterDoctor({
    ...SITA,
    tests: ['Blood count'],
    medicines: ['Paracetamol 500 mg'],
  });
  await query(`UPDATE consultations SET private_notes = 'Rule out chest infection' WHERE id = $1`, [
    consultationId,
  ]);
  await query(`UPDATE lab_orders SET status = 'reported', result = 'Normal' WHERE consultation_id = $1`, [
    consultationId,
  ]);
  const startsAt = timeInNepal('2026-12-29', '11:00');
  await book({ ...SITA, doctor: 'Dr. Sharma', startsAt, kind: 'follow_up', consultationId });

  const { body } = await visit(sita, ticketId);
  assert.deepEqual(body.advice, { title: 'Viral fever', text: 'Rest.', earlier: [] });
  const [{ name, morning, day, night, dose, isGiven }] = body.medicines;
  assert.deepEqual(
    [name, morning, day, night, dose, isGiven],
    ['Paracetamol 500 mg', true, false, true, '1 tablet after food, for 3 days', false],
  );
  assert.deepEqual([body.reports[0].name, body.reports[0].result], ['Blood count', 'Normal']);
  assert.deepEqual(body.nextVisit, {
    doctorName: 'Dr. Sharma',
    startsAt: startsAt.toISOString(),
    isOtherDoctor: false,
    yearNote: '',
  });

  const everything = JSON.stringify([body, (await ticket(ticketId)).body]);
  assert.doesNotMatch(everything, /chest|private/i);
});

test('nothing shows during the 10 seconds in which the doctor can undo', async () => {
  // The clock keeps running during a test, so each moment is set just before it is needed.
  const { ticketId, consultationId } = await addAfterDoctor({ ...SITA, tests: ['Urine'], at: 'Lab 1' });
  await query(
    `UPDATE stops SET finished_at = $2 WHERE id = (SELECT stop_id FROM consultations WHERE id = $1)`,
    [consultationId, NOW],
  );
  moveClockTo(0);
  const early = (await visit(sita, ticketId)).body;
  assert.deepEqual([early.advice, early.reports], [null, []]);
  moveClockTo(0);
  const held = (await ticket(ticketId)).body;
  assert.deepEqual(
    [held.status, held.place.isBeingSeen, held.afterDoctor],
    ['active', true, null],
  );

  moveClockTo(11 / 60);
  assert.equal((await visit(sita, ticketId)).body.advice.title, 'Viral fever');
  assert.equal((await ticket(ticketId)).body.afterDoctor.steps.title, 'You need a test');
});

test('an empty summary says that the doctor explained it in person', async () => {
  const { ticketId } = await addAfterDoctor({ ...SITA, summary: '' });
  const { body } = await visit(sita, ticketId);
  assert.equal(body.advice.text, 'Your doctor has explained this in person.');
});

test('kept medicine that the doctor saved again is listed once', async () => {
  const { ticketId } = await addAfterDoctor({ ...SITA, medicines: ['Mouthwash'], isKept: true });
  const seen = { ticketId, doctor: 'Dr. Sharma', endedAt: now(), minutes: 3, summary: 'All fine.' };
  await addMedicine((await addFinishedVisit(getPool(), seen)).id, 'Mouthwash');
  moveClockTo(1);
  const { body } = await visit(sita, ticketId);
  assert.equal(body.medicines.length, 1);
  assert.deepEqual(body.advice, { title: 'All fine', text: '', earlier: ['Viral fever. Rest.'] });
});

test('nobody can read the visit of another family, or one that is not there', async () => {
  const { ticketId } = await addAfterDoctor(SITA);
  const hari = await patientCookie('9800000002');
  for (const [id, expected] of [
    [ticketId, 404],
    [999_999, 404],
    ['old-link', 400],
  ]) {
    const { status, body } = await visit(hari, id);
    assert.deepEqual([status, body.error.message], [expected, 'We could not find this visit.']);
  }
  assert.equal((await visit(await staffCookie('1002'), ticketId)).status, 403);
});

test('the phone shows each step from the lab to the report', async () => {
  const { ticketId, orderIds } = await addAfterDoctor({ ...SITA, tests: ['Urine'], at: 'Lab 1' });
  const atLab = (await ticket(ticketId)).body.afterDoctor;
  assert.deepEqual(
    atLab.steps.steps.map(({ kind, location }) => [kind, location]),
    [
      ['lab', 'Ground floor, next to the stairs'],
      ['doctor', 'First floor, left side'],
    ],
  );

  await sampleNext(await staffCookie(LAB), [TODAY]);
  const waiting = (await ticket(ticketId)).body.afterDoctor;
  assert.deepEqual(
    [waiting.steps.title, waiting.steps.steps[1].detail],
    ['Wait for your report', 'Room 2, when the report is ready'],
  );

  await query(`UPDATE lab_orders SET expected_on = '2026-12-27' WHERE id = $1`, [orderIds[0]]);
  await query(`UPDATE tickets SET status = 'waiting_report' WHERE id = $1`, [ticketId]);
  const atHome = (await ticket(ticketId)).body.afterDoctor;
  assert.equal(atHome.steps, null);
  assert.deepEqual([atHome.report.readyOn, atHome.report.isLate], ['2026-12-27', false]);

  moveClockTo(6 * 24 * 60);
  assert.equal((await ticket(ticketId)).body.afterDoctor.report.isLate, true);
});
