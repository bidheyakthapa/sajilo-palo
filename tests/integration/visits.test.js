import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { POST as bookRoute } from '@/app/api/appointments/route';
import { GET as visitsRoute } from '@/app/api/visits/route';
import { addFinishedVisit, addTicket } from '@/db/seed/tickets';
import { getPool } from '@/lib/db/pool';
import { callRoute } from '@/tests/integration/callRoute';
import { idOf, query, scannedCookie, takeNumber } from '@/tests/integration/hospital';
import { moveClockTo, patientCookie } from '@/tests/integration/signIn';
import { setUpTestDatabase } from '@/tests/integration/testDatabase';

setUpTestDatabase('visits');
const SITA = '9800000001';
const HARI = '9800000002';
const ONE_DAY = 24 * 60;
before(() => moveClockTo(0)); // Tuesday 22 December, 10:41

const readVisits = async (phone) =>
  (await callRoute(visitsRoute, { cookie: await patientCookie(phone) })).body;

async function addPastVisit(day, status) {
  const arrivedAt = new Date(`${day}T10:30:00+05:45`);
  const visit = { patient: 'Hari Shrestha', department: 'Medicine', visitDate: day, arrivedAt };
  const { id } = await addTicket(getPool(), { ...visit, status });
  const endedAt = new Date(`${day}T11:00:00+05:45`);
  const seen = { ticketId: id, doctor: 'Dr. Thapa', endedAt, minutes: 10 };
  const summary = 'Viral fever. Rest at home.';
  const { id: consultationId } = await addFinishedVisit(getPool(), { ...seen, summary });
  const notes = `UPDATE consultations SET private_notes = 'Secret' WHERE id = $1`;
  await query(notes, [consultationId]);
  return id;
}

test('past visits are listed newest first, and only for the own account', async () => {
  await addPastVisit('2026-12-10', 'done');
  await addPastVisit('2026-12-17', 'waiting_report');

  const { past } = await readVisits(HARI);
  assert.deepEqual(past.map(({ visitDate, status, doctorName }) => [visitDate, status, doctorName]), [
    ['2026-12-17', 'waiting_report', 'Dr. Thapa'],
    ['2026-12-10', 'done', 'Dr. Thapa'],
  ]);
  assert.equal(past[1].title, 'Viral fever');
  assert.equal(JSON.stringify(past).includes('Secret'), false);
  assert.deepEqual((await readVisits(SITA)).past, []);
});

test('a visit shows only when the doctor can no longer take it back', async () => {
  const id = await addPastVisit('2026-12-22', 'done');
  const isListed = async () => (await readVisits(HARI)).past.some((visit) => visit.id === id);
  moveClockTo(19); // 11:00, the moment the doctor saved it
  assert.equal(await isListed(), false);
  moveClockTo(20);
  assert.equal(await isListed(), true);
  moveClockTo(0);
});

test('a booked patient keeps the booked time at check-in the next day', async () => {
  const startsAt = new Date('2026-12-23T10:45:00+05:45').toISOString();
  const body = {
    patientId: await idOf('patients', 'Hari Shrestha'),
    departmentId: await idOf('departments', 'Medicine'),
    startsAt,
  };
  await callRoute(bookRoute, { cookie: await patientCookie(HARI), body });
  assert.equal((await readVisits(HARI)).upcoming[0].isToday, false);

  moveClockTo(ONE_DAY);
  assert.equal((await readVisits(HARI)).upcoming[0].isToday, true);
  const { status, body: number } = await takeNumber(
    await scannedCookie(HARI),
    'Hari Shrestha',
    'Medicine',
  );
  assert.deepEqual([status, number.lateNote], [200, null]);
  const [ticket] = await query('SELECT kind FROM tickets WHERE id = $1', [number.ticketId]);
  assert.equal(ticket.kind, 'booking');
  assert.deepEqual((await readVisits(HARI)).upcoming, []);
});
