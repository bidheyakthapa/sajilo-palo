import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { GET as listClinics } from '@/app/api/clinics/route';
import { POST as checkInAtReception } from '@/app/api/reception/check-in/route';
import { POST as addPatient } from '@/app/api/reception/patients/route';
import { callRoute } from '@/tests/integration/callRoute';
import {
  idOf,
  putInLine,
  query,
  readLastStop,
  scannedCookie,
  sendEveryoneHome,
  takeNumber,
} from '@/tests/integration/hospital';
import { moveClockTo, staffCookie } from '@/tests/integration/signIn';
import { setUpTestDatabase } from '@/tests/integration/testDatabase';

setUpTestDatabase('nobody_available');
beforeEach(async () => {
  moveClockTo(0);
  await sendEveryoneHome();
});

const SITA = '9800000001';
const NO_EYE_DOCTOR = 'No eye doctor is here today. You can book a time.';

test('near closing time walk-ins are stopped, and the list says so too', async () => {
  const cookie = await scannedCookie(SITA);
  const minutesUntil = (hour, minute) => (hour - 10) * 60 + minute - 41;
  await query(`UPDATE stations SET status = 'closed' WHERE name IN ('Dr. Karki', 'Dr. Sharma')`);
  try {
    moveClockTo(minutesUntil(15, 20)); // Dr. Thapa goes home at 16:00
    const lateCookie = await scannedCookie(SITA);
    for (const patient of ['Hari Shrestha', 'Gita Basnet', 'Laxmi KC', 'Rojina Maharjan']) {
      await putInLine({ patient, at: 'Dr. Thapa', minutes: 10 });
    }
    const message = 'Medicine cannot take more walk-ins today. You can book a time.';
    const { status, body } = await takeNumber(lateCookie, 'Sita Rai', 'Medicine');
    assert.deepEqual([status, body.error.message], [409, message]);

    const clinics = (await callRoute(listClinics, { cookie })).body;
    assert.deepEqual([clinics[0].waitMinutes, clinics[0].problem], [null, message]);
  } finally {
    await query(`UPDATE stations SET status = 'open' WHERE name IN ('Dr. Karki', 'Dr. Sharma')`);
  }
});

test('when the only doctor has left there is no number', async () => {
  const cookie = await scannedCookie(SITA);
  await query(`UPDATE stations SET status = 'closed' WHERE name = 'Dr. Lama'`);
  const { status, body } = await takeNumber(cookie, 'Sita Rai', 'Eye');
  await query(`UPDATE stations SET status = 'open' WHERE name = 'Dr. Lama'`);
  const message = 'No eye doctor is here any more today. You can book a time.';
  assert.deepEqual([status, body.error.message], [409, message]);
});

test('when no window is open, the patient waits for the next one that opens', async () => {
  await query(`UPDATE stations SET status = 'closed' WHERE name LIKE 'Window%'`);
  const { body } = await takeNumber(await scannedCookie(SITA), 'Sita Rai', 'Medicine');
  await query(`UPDATE stations SET status = 'open' WHERE name IN ('Window 1', 'Window 2')`);
  assert.equal(body.goTo, 'the payment windows');
  const stop = await readLastStop(body.ticketId);
  assert.deepEqual([stop.station, stop.can_move], [null, true]);
});

test('on a weekday when no eye doctor works, the list and the check-in say so', async () => {
  moveClockTo(24 * 60); // Wednesday. Dr. Lama works on Tuesday and Thursday
  const cookie = await scannedCookie(SITA);
  const clinics = (await callRoute(listClinics, { cookie })).body;
  const eye = clinics.find(({ name }) => name === 'Eye');
  assert.deepEqual([eye.waitMinutes, eye.problem], [null, NO_EYE_DOCTOR]);
  assert.equal(clinics.find(({ name }) => name === 'Medicine').problem, null);

  const { status, body } = await takeNumber(cookie, 'Sita Rai', 'Eye');
  assert.deepEqual([status, body.error.message], [409, NO_EYE_DOCTOR]);
});

test('reception hears what to tell the patient, because it cannot book for them', async () => {
  moveClockTo(24 * 60);
  const cookie = await staffCookie('2001');
  const departmentId = await idOf('departments', 'Eye');
  const patientId = await idOf('patients', 'Hari Shrestha');
  const known = { patientId, departmentId, hasCard: false };
  const { status, body } = await callRoute(checkInAtReception, { cookie, body: known });
  const reason = 'No eye doctor is here today.';
  assert.equal(status, 409);
  assert.equal(body.error.message, `${reason} The patient can book a time on a phone.`);

  const person = { name: 'Kamala Rai', age: '55', sex: 'female', hasCard: false, departmentId };
  const messageFor = async (phone) =>
    (await callRoute(addPatient, { cookie, body: { ...person, phone } })).body.error.message;
  assert.equal(await messageFor(''), `${reason} The patient can come on another day.`);
  assert.equal(await messageFor('9812121212'), `${reason} The patient can book a time on a phone.`);
});
