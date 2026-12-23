import { GET as listDoctors, POST as addDoctorRoute } from '@/app/api/admin/doctors/route';
import { POST as saveDoctorRoute } from '@/app/api/admin/doctors/[id]/route';
import { insertRow } from '@/db/seed/rows';
import { timeInNepal } from '@/db/seed/dates';
import { getPool } from '@/lib/db/pool';
import { callRoute } from '@/tests/integration/callRoute';
import { idOf, query } from '@/tests/integration/hospital';
import { staffCookie } from '@/tests/integration/signIn';

export const adminCookie = () => staffCookie('9001');

/** The admin's list entry of one doctor, with the version that a form needs. */
export async function readDoctor(cookie, name) {
  const { body } = await callRoute(listDoctors, { cookie });
  return body.doctors.find((doctor) => doctor.name === name);
}

/** Saves a doctor's form with some changes, the way the page does. */
export async function saveDoctor(cookie, name, changes) {
  const { id, version, departmentId, days, breaks } = await readDoctor(cookie, name);
  const body = { version, name, departmentId, days, breaks, ...changes };
  return callRoute(saveDoctorRoute, { cookie, params: { id: String(id) }, body });
}

export function addDoctor(cookie, details) {
  return callRoute(addDoctorRoute, { cookie, body: details });
}

/** One working day with the same hours that Dr. Sharma has. */
export async function dayIn(room, weekday, startsAt = '10:00', endsAt = '14:00') {
  return { weekday, roomId: await idOf('rooms', room), startsAt, endsAt };
}

/** Books a visit in the coming days, without the rules for patients. */
export async function bookOn(date, clock, { patient, doctor, kind = 'booking' }) {
  return insertRow(getPool(), 'appointments', {
    patient_id: await idOf('patients', patient),
    station_id: await idOf('stations', doctor),
    starts_at: timeInNepal(date, clock),
    kind,
  });
}

export async function cancelAllBookings() {
  await query(`UPDATE appointments SET status = 'cancelled'`);
}

/** Does an action, and says yes to its question if there is one. Returns { question, answer }. */
export async function agree(send) {
  const first = await send({});
  const { question } = first.body;
  if (!question) return { question: null, answer: first };
  return { question, answer: await send({ agreedTo: question }) };
}
