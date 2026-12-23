import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { GET as readRoute } from '@/app/api/appointments/route';
import { POST as takeBackRoute } from '@/app/api/lab/reports/take-back/route';
import { GET as readyRoute } from '@/app/api/reception/ready-reports/route';
import { POST as checkInRoute } from '@/app/api/reception/return-visits/[id]/check-in/route';
import { POST as undoRoute } from '@/app/api/reception/tickets/[id]/undo/route';
import { POST as bookRoute } from '@/app/api/return-visits/[id]/route';
import { GET as timesRoute } from '@/app/api/return-visits/[id]/times/route';
import { addSlowReport } from '@/db/scenarios/slowReports';
import { insertRow } from '@/db/seed/rows';
import { getPool } from '@/lib/db/pool';
import { LAB, TODAY } from '@/tests/integration/afterDoctor';
import { callRoute } from '@/tests/integration/callRoute';
import { book as bookVisit, idOf, putInLine, query, readLastStop, readTicketStatus } from '@/tests/integration/hospital';
import { moveClockTo, patientCookie, staffCookie } from '@/tests/integration/signIn';
import { setUpTestDatabase } from '@/tests/integration/testDatabase';

// Gita saw Dr. Sharma 9 days ago, so her ticket no longer covers a visit. Her report is ready.
setUpTestDatabase('return_time');
const GITA = '9800000003';
const HARI = '9800000002';
const at = (date, clock) => new Date(`${date}T${clock}:00+05:45`);
const THURSDAY = at('2026-12-24', '11:00');
let gita;

beforeEach(async () => {
  moveClockTo(0); // Tuesday 22 December, 10:41
  await query('DELETE FROM leaves');
  await query('UPDATE tickets SET appointment_id = NULL');
  await query('DELETE FROM appointments');
  await query(`UPDATE tickets SET status = 'cancelled'`);
  await query(`UPDATE stops SET status = 'cancelled' WHERE status = 'waiting'`);
  await query(`UPDATE patients SET account_id = (SELECT id FROM accounts WHERE phone = $1)
    WHERE name = 'Gita Basnet'`, [GITA]);
  gita = await addReady('Gita Basnet');
});

function addReady(patient, result = 'No bacteria found.') {
  return addSlowReport(getPool(), TODAY, { patient, doctor: 'Dr. Sharma', seen: 9, due: 0, result });
}

const reception = () => staffCookie('2001');
const on = (cookie, more) => ({ cookie, params: { id: gita.ticketId }, ...more });
const errorOf = ({ status, body }) => [status, body.error?.message];
const book = (cookie, body = { startsAt: THURSDAY }) => callRoute(bookRoute, on(cookie, { body }));
const readTimes = async (cookie) => (await callRoute(timesRoute, on(cookie))).body;

async function takeReportBack() {
  const cookie = await staffCookie(LAB);
  const { status } = await callRoute(takeBackRoute, { cookie, body: { orderId: gita.orderId } });
  assert.equal(status, 200);
}

async function listReady(search = '') {
  const { body } = await callRoute(readyRoute, { cookie: await reception(), search: `search=${search}` });
  return body.map(({ name }) => name);
}

test('the patient picks a free time with the same doctor, and it costs nothing', async () => {
  const cookie = await patientCookie(GITA);
  const { doctorName, doctors, days } = await readTimes(cookie);
  assert.deepEqual([doctorName, doctors.length], ['Dr. Sharma', 1]);
  assert.ok(days.every(({ fee }) => fee === 0));

  assert.equal((await book(cookie)).status, 200);
  assert.equal(await readTicketStatus(gita.ticketId), 'waiting_report');
  const [row] = await query('SELECT kind, from_consultation_id FROM appointments');
  assert.deepEqual(row, { kind: 'follow_up', from_consultation_id: gita.consultationId });
  const [visit] = (await callRoute(readRoute, { cookie })).body;
  assert.equal(visit.feeNote, 'Free, for your report');
  assert.equal(visit.isReportMissing, false);
});

test('one report gives one visit, even when phone and reception book together', async () => {
  const body = { startsAt: at('2026-12-27', '11:00') };
  const cookies = [await patientCookie(GITA), await reception()];
  const answers = await Promise.all([book(cookies[0]), book(cookies[1], body)]);
  assert.deepEqual(answers.map(({ status }) => status).sort(), [200, 409]);
  const refused = answers.find(({ status }) => status === 409);
  assert.match(refused.body.error.message, /^Gita already has a time for this report, on /);
});

test('nobody can reach the report visit of another account', async () => {
  const cookie = await patientCookie(HARI);
  const message = 'We could not find this visit.';
  assert.deepEqual(errorOf(await book(cookie)), [404, message]);
  assert.deepEqual(errorOf(await callRoute(timesRoute, on(cookie))), [404, message]);
  const checkIn = await callRoute(checkInRoute, on(cookie, { body: {} }));
  assert.equal(checkIn.status, 403);
});

test('there is no time to pick before the report is ready', async () => {
  await takeReportBack();
  const message = 'The report is not ready yet.';
  assert.deepEqual(errorOf(await book(await patientCookie(GITA))), [409, message]);
});

test('when the lab takes a report back, a booked visit stays and says so', async () => {
  const cookie = await patientCookie(GITA);
  await book(cookie);
  await takeReportBack();
  const [visit] = (await callRoute(readRoute, { cookie })).body;
  assert.deepEqual([visit.startsAt, visit.isReportMissing], [THURSDAY.toISOString(), true]);
});

test('another doctor may be chosen when the own doctor is away for a week', async () => {
  const cookie = await patientCookie(GITA);
  const leave = { station_id: await idOf('stations', 'Dr. Sharma'), from_date: TODAY };
  await insertRow(getPool(), 'leaves', { ...leave, to_date: '2027-01-01' });
  const { awayDoctorName, doctors } = await readTimes(cookie);
  assert.deepEqual([awayDoctorName, doctors.length], ['Dr. Sharma', 4]);

  const doctorId = await idOf('stations', 'Dr. Thapa');
  assert.equal((await book(cookie, { startsAt: THURSDAY, doctorId })).status, 200);
});

test('reception sees who has no phone, and finds the others by name', async () => {
  assert.deepEqual(await listReady(), []);
  assert.deepEqual(await listReady('gita'), ['Gita Basnet']);
  await query(`UPDATE patients SET account_id = NULL WHERE name = 'Gita Basnet'`);
  await addReady('Hari Shrestha', null);
  assert.deepEqual(await listReady(), ['Gita Basnet']);

  const { body } = await callRoute(readyRoute, { cookie: await reception() });
  assert.deepEqual(Object.keys(body[0]).sort(), ['code', 'hasPhone', 'name', 'ticketId', 'visitDate']);
  await book(await reception());
  assert.deepEqual(await listReady(), []);
  assert.equal((await callRoute(readyRoute, { cookie: await patientCookie(HARI) })).status, 403);
});

test('someone at reception is checked in at once, free, with the same doctor', async () => {
  await query(`UPDATE patients SET account_id = NULL WHERE name = 'Gita Basnet'`);
  const { status, body } = await callRoute(checkInRoute, on(await reception(), { body: {} }));
  assert.equal(status, 200);
  assert.deepEqual([body.mustPay, body.goTo], [false, 'Room 2, Dr. Sharma']);
  assert.equal(await readTicketStatus(gita.ticketId), 'done');
  const { due_at: dueAt } = await readLastStop(body.ticketId);
  assert.deepEqual(dueAt, at(TODAY, '10:45'));

  await callRoute(undoRoute, { cookie: await reception(), params: { id: body.ticketId }, body: {} });
  assert.equal(await readTicketStatus(gita.ticketId), 'waiting_report');
  const [appointment] = await query('SELECT status FROM appointments');
  assert.equal(appointment.status, 'booked');
});

test('checking in at once skips a time when the patient has another visit', async () => {
  await bookVisit({ patient: 'Gita Basnet', doctor: 'Dr. Joshi', startsAt: at(TODAY, '10:45') });
  const { body } = await callRoute(checkInRoute, on(await reception(), { body: {} }));
  assert.deepEqual((await readLastStop(body.ticketId)).due_at, at(TODAY, '11:00'));
  // The screen compares this with the time on its button, and tells the clerk.
  assert.equal(body.startsAt, at(TODAY, '11:00').toISOString());
});

test('someone who has a number in the clinic today is told so', async () => {
  const { ticketId } = await putInLine({ patient: 'Gita Basnet', at: 'Dr. Thapa' });
  const [{ code }] = await query('SELECT code FROM tickets WHERE id = $1', [ticketId]);
  const answer = await callRoute(checkInRoute, on(await reception(), { body: {} }));
  assert.deepEqual(errorOf(answer), [409, `Gita already has number ${code} in Medicine.`]);
});

test('when no time is left today, nothing is saved', async () => {
  moveClockTo(195); // 13:56, and Dr. Sharma goes home at 14:00
  const answer = await callRoute(checkInRoute, on(await reception(), { body: {} }));
  const message = 'No free time is left today. Please pick another day.';
  assert.deepEqual(errorOf(answer), [409, message]);
  assert.deepEqual(await query('SELECT id FROM appointments'), []);
});
