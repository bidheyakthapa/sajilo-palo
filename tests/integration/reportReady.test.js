import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { POST as phoneRoute } from '@/app/api/check-in/route';
import { POST as receptionRoute } from '@/app/api/reception/check-in/route';
import { POST as bookRoute } from '@/app/api/return-visits/[id]/route';
import { GET as offerRoute } from '@/app/api/return-visits/route';
import { addSlowReport } from '@/db/scenarios/slowReports';
import { getPool } from '@/lib/db/pool';
import { callRoute } from '@/tests/integration/callRoute';
import { book, idOf, putInLine, query, scannedCookie } from '@/tests/integration/hospital';
import { moveClockTo, patientCookie, staffCookie } from '@/tests/integration/signIn';
import { setUpTestDatabase } from '@/tests/integration/testDatabase';

// Gita saw Dr. Sharma 9 days ago. Her report is ready, and she wants a normal number.
setUpTestDatabase('report_ready');
const TODAY = '2026-12-22';
const GITA = '9800000003';
const MESSAGE = "Gita's report is ready. The visit with Dr. Sharma is free.";
let ticketId;

beforeEach(async () => {
  moveClockTo(0); // Tuesday 22 December, 10:41
  await query(`UPDATE stops SET status = 'cancelled' WHERE status = 'waiting'`);
  await query(`UPDATE tickets SET status = 'cancelled', appointment_id = NULL`);
  await query('DELETE FROM appointments');
  await query('DELETE FROM payments');
  await addReport('No bacteria found.');
});

async function addReport(result) {
  const report = { patient: 'Gita Basnet', doctor: 'Dr. Sharma', seen: 9, due: 0, result };
  ({ ticketId } = await addSlowReport(getPool(), TODAY, report));
}

async function visitOf(department, more) {
  const patientId = await idOf('patients', 'Gita Basnet');
  return { patientId, departmentId: await idOf('departments', department), ...more };
}

const onPhone = async (department, more) =>
  callRoute(phoneRoute, { cookie: await scannedCookie(GITA), body: await visitOf(department, more) });
const atReception = async (more) =>
  callRoute(receptionRoute, {
    cookie: await staffCookie('2001'),
    body: await visitOf('Medicine', { hasCard: false, ...more }),
  });
const errorOf = ({ status, body }) => [status, body.error?.code, body.error?.message];
const countNumbers = async () =>
  (await query(`SELECT id FROM tickets WHERE visit_date = $1`, [TODAY])).length;

test('phone and reception say that the visit is free before a number costs money', async () => {
  const before = await countNumbers();
  assert.deepEqual(errorOf(await onPhone('Medicine')), [409, 'report_ready', MESSAGE]);
  assert.deepEqual(errorOf(await atReception()), [409, 'report_ready', MESSAGE]);
  assert.equal(await countNumbers(), before);
});

test('a normal booking today asks the same', async () => {
  const startsAt = new Date(`${TODAY}T10:45:00+05:45`);
  await book({ patient: 'Gita Basnet', doctor: 'Dr. Karki', startsAt });
  assert.equal(errorOf(await onPhone('Medicine'))[1], 'report_ready');
});

test('the patient may still choose the normal number, and pays', async () => {
  const { status, body } = await onPhone('Medicine', { acceptsFee: true });
  assert.deepEqual([status, body.mustPay], [200, true]);
});

test('nobody is asked in another department, or when they have a time already', async () => {
  assert.equal((await onPhone('Dental')).status, 200);

  const startsAt = new Date('2026-12-24T11:00:00+05:45');
  const cookie = await patientCookie(GITA);
  await callRoute(bookRoute, { cookie, params: { id: ticketId }, body: { startsAt } });
  assert.equal((await atReception()).status, 200);
});

test('nobody is asked while the report is still missing', async () => {
  await query(`UPDATE tickets SET status = 'cancelled' WHERE id = $1`, [ticketId]);
  await addReport(null);
  assert.equal((await onPhone('Medicine')).status, 200);
});

test('the question knows the doctor and the ticket, but only for the own family', async () => {
  const { patientId, departmentId } = await visitOf('Medicine');
  const search = `patientId=${patientId}&departmentId=${departmentId}`;
  const ask = async (cookie) => callRoute(offerRoute, { cookie, search });
  const expected = { ticketId, doctorName: 'Dr. Sharma', name: 'Gita Basnet' };
  assert.deepEqual((await ask(await patientCookie(GITA))).body, expected);
  assert.deepEqual((await ask(await staffCookie('2001'))).body, expected);
  assert.equal((await ask(await patientCookie('9800000002'))).status, 404);
});

test('a report visit cannot be today while the patient has a number there', async () => {
  await putInLine({ patient: 'Gita Basnet', at: 'Dr. Thapa' });
  const startsAt = new Date(`${TODAY}T12:00:00+05:45`);
  const cookie = await patientCookie(GITA);
  const answer = await callRoute(bookRoute, { cookie, params: { id: ticketId }, body: { startsAt } });
  assert.equal(answer.status, 409);
  assert.match(answer.body.error.message, /^Gita already has number M\d+ in Medicine\.$/);
});
