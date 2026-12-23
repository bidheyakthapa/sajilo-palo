import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { GET as prepare, POST as takeNumber } from '@/app/api/check-in/route';
import { POST as checkIn } from '@/app/api/reception/check-in/route';
import { GET as listVisits } from '@/app/api/reception/visits/route';
import { callRoute } from '@/tests/integration/callRoute';
import {
  idOf,
  query,
  readLastStop,
  scannedCookie,
  sendEveryoneHome,
} from '@/tests/integration/hospital';
import { moveClockTo, staffCookie } from '@/tests/integration/signIn';
import { setUpTestDatabase } from '@/tests/integration/testDatabase';

// Maya has a follow-up with Dr. Thapa at 11:10. Anita has a booking with Dr. Karki.
setUpTestDatabase('doctor_away');
const MAYA = '9800000009';

beforeEach(async () => {
  moveClockTo(0);
  await query(`UPDATE stations SET status = 'closed' WHERE name IN ('Dr. Thapa', 'Dr. Karki')`);
  await sendEveryoneHome();
  await query(`UPDATE appointments SET status = 'booked' WHERE status = 'arrived'`);
});

const visitOf = async (patient, more = {}) => ({
  patientId: await idOf('patients', patient),
  departmentId: await idOf('departments', 'Medicine'),
  ...more,
});

test('the arrivals say that the doctor of a follow-up is away, but not for a booking', async () => {
  const { body } = await callRoute(listVisits, { cookie: await staffCookie('2001') });
  const find = (name) => body.visits.find((visit) => visit.name === name);
  assert.equal(find('Maya Tamang').isDoctorAway, true);
  assert.equal(find('Maya Tamang').note, 'Follow-up. Dr. Thapa is away today');
  assert.equal(find('Anita Gurung').isDoctorAway, false);
});

test('reception must choose before a follow-up goes to another doctor', async () => {
  const cookie = await staffCookie('2001');
  const body = await visitOf('Maya Tamang', { hasCard: false });
  const refused = await callRoute(checkIn, { cookie, body });
  const message = 'Dr. Thapa is away today. Choose another doctor or another day.';
  assert.deepEqual([refused.status, refused.body.error.message], [409, message]);
  const [{ status }] = await query('SELECT status FROM appointments WHERE patient_id = $1', [
    body.patientId,
  ]);
  assert.equal(status, 'booked');

  const accepted = await callRoute(checkIn, {
    cookie,
    body: { ...body, acceptsOtherDoctor: true },
  });
  assert.equal(accepted.status, 200);
  assert.equal(accepted.body.goTo, 'Room 2, Dr. Sharma');
  const stop = await readLastStop(accepted.body.ticketId);
  assert.deepEqual(
    [stop.station, stop.due_at?.toISOString()],
    ['Dr. Sharma', '2026-12-22T05:25:00.000Z'],
  );
});

test('a patient is asked the same on the phone', async () => {
  const cookie = await scannedCookie(MAYA);
  const [maya] = (await callRoute(prepare, { cookie })).body.people;
  assert.deepEqual([maya.isDoctorAway, maya.bookedDoctorName], [true, 'Dr. Thapa']);
  // "Pick another day" opens this appointment.
  const [{ id }] = await query('SELECT id FROM appointments WHERE patient_id = $1', [maya.id]);
  assert.equal(maya.bookedId, id);

  const body = await visitOf('Maya Tamang');
  assert.equal((await callRoute(takeNumber, { cookie, body })).body.error.code, 'doctor_away');
  const accepted = await callRoute(takeNumber, {
    cookie,
    body: { ...body, acceptsOtherDoctor: true },
  });
  assert.equal(accepted.body.goTo, 'Room 2, Dr. Sharma');
});

test('a booked patient is not asked, because they never chose a doctor', async () => {
  const body = await visitOf('Anita Gurung', { hasCard: false });
  assert.equal((await callRoute(checkIn, { cookie: await staffCookie('2001'), body })).status, 200);
});
