import { ApiError } from '@/lib/api/ApiError';
import { lockDepartments } from '@/lib/db/lockDepartments';
import { getPool } from '@/lib/db/pool';
import { withTransaction } from '@/lib/db/transaction';
import { changeAppointmentStatus } from '@/lib/repositories/appointments';
import { changeAppointmentTime, findAppointment } from '@/lib/repositories/patientAppointments';
import { lockPatient } from '@/lib/repositories/patients';
import { describeAppointment } from '@/lib/services/booking/describeAppointment';
import { listTimesOfVisit, takeTimeForVisit } from '@/lib/services/booking/doctorChoice';
import { keepFee } from '@/lib/services/booking/visitCost';
import { keepsFree } from '@/lib/services/booking/visitFee';
import { expectChange } from '@/lib/services/queue/expectChange';
import { dateInNepal, now, todayInNepal } from '@/lib/time/clock';

/** One appointment of the account, for its own page. */
export async function readAppointment(user, id) {
  return describeAppointment(getPool(), await findOwnAppointment(getPool(), user, id));
}

/** The free times that an appointment can move to. */
export async function listNewTimes(user, { id, doctorId }) {
  const appointment = await findOwnAppointment(getPool(), user, id);
  return listTimesOfVisit(getPool(), appointment, doctorId, now().getTime());
}

/**
 * Moves an appointment to another free time. The old time becomes free for others.
 * A free visit that moves because the doctor is away stays free on the new day.
 */
export async function moveAppointment(user, { id, startsAt, doctorId }) {
  const time = now().getTime();
  await withTransaction(async (db) => {
    const { patientId, departmentId } = await findOwnAppointment(db, user, id);
    await lockPatient(db, patientId);
    await lockDepartments(db, [departmentId]);
    // Read again, because it may have changed while we waited for the locks.
    const appointment = await findOwnAppointment(db, user, id);
    const stationId = await takeTimeForVisit(db, appointment, { startsAt, doctorId }, time);
    const staysFree = keepsFree(appointment);
    expectChange(await changeAppointmentTime(db, id, { stationId, startsAt, staysFree }));
    if (staysFree) {
      const date = dateInNepal(appointment.startsAt);
      await keepFee(db, appointment, { date, fromId: id, toId: id });
    }
  });
}

/** Cancels an appointment. Its time becomes free for others. */
export async function cancelAppointment(user, id) {
  await findOwnAppointment(getPool(), user, id);
  const change = { from: 'booked', to: 'cancelled' };
  expectChange(await changeAppointmentStatus(getPool(), id, change));
}

/** Nobody can read or change an appointment of another account. */
async function findOwnAppointment(db, { accountId }, id) {
  const appointment = await findAppointment(db, { id, today: todayInNepal() });
  if (appointment?.accountId !== accountId) {
    throw new ApiError(404, 'not_found', 'We could not find this visit.');
  }
  if (appointment.status !== 'booked') {
    throw new ApiError(409, 'not_booked', 'This visit can no longer be changed.');
  }
  return appointment;
}
