import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { POST as addLeave } from '@/app/api/admin/doctors/[id]/leave/route';
import { GET as listDuty } from '@/app/api/admin/booking-duty/route';
import { POST as moveRoute } from '@/app/api/appointments/[id]/move/route';
import { GET as readRoute } from '@/app/api/appointments/[id]/route';
import { GET as newTimesRoute } from '@/app/api/appointments/[id]/times/route';
import { POST as bookRoute } from '@/app/api/appointments/route';
import { GET as timesRoute } from '@/app/api/appointments/times/route';
import { POST as checkInRoute } from '@/app/api/reception/check-in/route';
import { addFollowUp } from '@/db/seed/appointments';
import { getPool } from '@/lib/db/pool';
import { callRoute } from '@/tests/integration/callRoute';
import { idOf, query, readLastStop, sendEveryoneHome } from '@/tests/integration/hospital';
import { moveClockTo, patientCookie, staffCookie } from '@/tests/integration/signIn';
import { setUpTestDatabase } from '@/tests/integration/testDatabase';
import { adminCookie, agree, readDoctor, saveDoctor } from '@/tests/integration/admin/adminHelpers';

// Each test changes something as the admin, and then looks at it as a patient.
// Today is Tuesday 22 December 2026, 10:41. In Medicine, Dr. Karki takes the bookings. On a
// Tuesday, Dr. Thapa works from 10 to 4 and Dr. Sharma from 10 to 2.
setUpTestDatabase('admin_patients');
const [SITA, HARI] = ['9800000001', '9800000002'];
const NEXT_TUESDAY = '2026-12-29';
const ONE_WEEK = 7 * 24 * 60;
const at = (date, clock) => new Date(`${date}T${clock}:00+05:45`);
let plans;

beforeEach(async () => {
  moveClockTo(0);
  await sendEveryoneHome();
  await query('DELETE FROM leaves');
  await query('UPDATE tickets SET appointment_id = NULL');
  await query('DELETE FROM appointments');
  const names = ['Dr. Sharma', 'Dr. Lama'];
  plans ??= await Promise.all(names.map(async (name) => readDoctor(await adminCookie(), name)));
  for (const { name, days, breaks } of plans) await saveDoctor(await adminCookie(), name, { days, breaks });
});

async function giveLeave(doctor, date) {
  const cookie = await adminCookie();
  const params = { id: String(await idOf('stations', doctor)) };
  const body = { fromDate: date, toDate: date };
  return agree((more) => callRoute(addLeave, { cookie, params, body: { ...body, ...more } }));
}

/** Lets a doctor go home earlier on one weekday, as the admin's form does. */
async function endEarlier(doctor, weekday, endsAt) {
  const cookie = await adminCookie();
  const { days } = await readDoctor(cookie, doctor);
  const shorter = days.map((day) => (day.weekday === weekday ? { ...day, endsAt } : day));
  return agree((more) => saveDoctor(cookie, doctor, { days: shorter, ...more }));
}

async function bookAs(phone, patient, startsAt, department = 'Medicine') {
  const body = {
    patientId: await idOf('patients', patient),
    departmentId: await idOf('departments', department),
    startsAt,
  };
  return callRoute(bookRoute, { cookie: await patientCookie(phone), body });
}

/** The free times that Hari sees for a new booking on one day, such as ['10:00', '10:15']. */
async function readFreeTimes(date) {
  const patientId = await idOf('patients', 'Hari Shrestha');
  const search = `patientId=${patientId}&departmentId=${await idOf('departments', 'Medicine')}`;
  const { body } = await callRoute(timesRoute, { cookie: await patientCookie(HARI), search });
  return body.days.find((day) => day.date === date)?.times ?? [];
}

async function ownVisit(phone, id) {
  const options = { cookie: await patientCookie(phone), params: { id: String(id) } };
  return {
    read: async () => (await callRoute(readRoute, options)).body,
    times: async () => (await callRoute(newTimesRoute, options)).body,
    move: (body) => callRoute(moveRoute, { ...options, body }),
  };
}

const doctorOf = async (id) =>
  (
    await query(
      `SELECT stations.name, stays_free FROM appointments
       JOIN stations ON stations.id = station_id WHERE appointments.id = $1`,
      [id],
    )
  )[0];

test('patients can book on a day when the usual doctor is on leave', async () => {
  await giveLeave('Dr. Karki', NEXT_TUESDAY);
  const { departments } = (await callRoute(listDuty, { cookie: await adminCookie() })).body;
  assert.equal(departments[0].changes[0].standInName, 'Dr. Thapa');

  const times = await readFreeTimes(NEXT_TUESDAY);
  assert.equal(times[0], at(NEXT_TUESDAY, '10:00').toISOString());
  assert.equal(times.at(-1), at(NEXT_TUESDAY, '15:45').toISOString(), 'the hours of Dr. Thapa');
  const booked = await bookAs(HARI, 'Hari Shrestha', times[0]);
  assert.equal(booked.status, 200);
  assert.equal((await doctorOf(booked.body.id)).name, 'Dr. Thapa');
});

test('nobody can book when no doctor of the department is at work', async () => {
  for (const doctor of ['Dr. Karki', 'Dr. Thapa', 'Dr. Sharma']) await giveLeave(doctor, NEXT_TUESDAY);
  assert.deepEqual(await readFreeTimes(NEXT_TUESDAY), []);
  const startsAt = at(NEXT_TUESDAY, '10:00');
  assert.equal((await bookAs(HARI, 'Hari Shrestha', startsAt)).status, 409);
});

test('someone who booked before the leave keeps the time, and sees the doctor who takes over', async () => {
  const startsAt = at(NEXT_TUESDAY, '10:45');
  const { id } = (await bookAs(SITA, 'Sita Rai', startsAt)).body;
  assert.equal((await doctorOf(id)).name, 'Dr. Karki');

  const { question } = await giveLeave('Dr. Karki', NEXT_TUESDAY);
  assert.equal(question, '1 booking keeps its time, with another doctor.');
  const visit = await (await ownVisit(SITA, id)).read();
  assert.deepEqual([visit.isDoctorAway, visit.roomName], [false, null]);

  // Nobody else can take this time with Dr. Thapa, but Sita can still choose it.
  assert.ok(!(await readFreeTimes(NEXT_TUESDAY)).includes(startsAt.toISOString()));
  assert.equal((await bookAs(HARI, 'Hari Shrestha', startsAt)).body.error.code, 'time_taken');
  const own = (await (await ownVisit(SITA, id)).times()).days.find(({ date }) => date === NEXT_TUESDAY);
  assert.ok(own.times.includes(startsAt.toISOString()));

  await query(`UPDATE departments SET ticket_fee = 0 WHERE name = 'Medicine'`);
  moveClockTo(ONE_WEEK);
  const body = {
    patientId: await idOf('patients', 'Sita Rai'),
    departmentId: await idOf('departments', 'Medicine'),
    hasCard: false,
  };
  const number = await callRoute(checkInRoute, { cookie: await staffCookie('2001'), body });
  await query(`UPDATE departments SET ticket_fee = 500 WHERE name = 'Medicine'`);
  assert.equal(number.body.goTo, 'Room 3, Dr. Thapa');
  assert.equal((await readLastStop(number.body.ticketId)).due_at.toISOString(), startsAt.toISOString());
});

test('a free follow-up outside the new hours must move, and stays free', async () => {
  // Hari paid on Sunday 20 December, so the ticket covers until Sunday 27 December.
  const followUp = { patient: 'Hari Shrestha', doctor: 'Dr. Sharma' };
  const { id } = await addFollowUp(getPool(), '2026-12-22', {
    ...followUp,
    startsAt: at('2026-12-27', '12:30'),
  });
  const hari = await ownVisit(HARI, id);
  const later = at('2026-12-31', '10:00');
  const feeOf = async () => (await hari.times()).days.find(({ date }) => date === '2026-12-31').fee;
  assert.deepEqual([(await hari.read()).isDoctorAway, await feeOf()], [false, 500]);

  const { question } = await endEarlier('Dr. Sharma', 0, '12:30');
  assert.match(question, /^1 booked visit loses its time\. The patient is asked to pick another day\./);

  assert.equal((await hari.read()).isDoctorAway, true);
  const { awayDoctorName, doctors } = await hari.times();
  assert.deepEqual([awayDoctorName, doctors.length > 1], ['Dr. Sharma', true]);
  assert.equal(await feeOf(), 0);
  assert.equal((await hari.move({ startsAt: later })).status, 200);
  assert.deepEqual(await doctorOf(id), { name: 'Dr. Sharma', stays_free: true });
  assert.equal((await hari.read()).feeNote, 'Free with your last ticket');
});

test('a visit inside the new hours stays as it is', async () => {
  const startsAt = at('2026-12-27', '12:15');
  const { id } = await addFollowUp(getPool(), '2026-12-22', {
    patient: 'Hari Shrestha',
    doctor: 'Dr. Sharma',
    startsAt,
  });
  assert.equal((await endEarlier('Dr. Sharma', 0, '12:30')).question, null);
  assert.equal((await (await ownVisit(HARI, id)).read()).isDoctorAway, false);
});

test('a booking is away only when nobody of the department is there at that time', async () => {
  // Dr. Lama is the only eye doctor.
  const eye = (await bookAs(HARI, 'Hari Shrestha', at(NEXT_TUESDAY, '13:00'), 'Eye')).body;
  const { question } = await endEarlier('Dr. Lama', 2, '12:00');
  assert.match(question, /^1 booked visit loses its time/);
  assert.equal((await (await ownVisit(HARI, eye.id)).read()).isDoctorAway, true);
});

test('on the day itself, check-in knows the new hours too', async () => {
  await addFollowUp(getPool(), '2026-12-22', {
    patient: 'Hari Shrestha',
    doctor: 'Dr. Sharma',
    startsAt: at('2026-12-22', '13:30'),
  });
  await endEarlier('Dr. Sharma', 2, '12:30');
  moveClockTo(165); // 13:26
  const body = {
    patientId: await idOf('patients', 'Hari Shrestha'),
    departmentId: await idOf('departments', 'Medicine'),
    hasCard: false,
  };
  const cookie = await staffCookie('2001');
  const refused = await callRoute(checkInRoute, { cookie, body });
  assert.equal(refused.body.error.code, 'doctor_away');
  const accepted = await callRoute(checkInRoute, { cookie, body: { ...body, acceptsOtherDoctor: true } });
  assert.equal(accepted.status, 200);
  assert.notEqual((await readLastStop(accepted.body.ticketId)).station, 'Dr. Sharma');
});
