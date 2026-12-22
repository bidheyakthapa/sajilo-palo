import { ApiError } from '@/lib/api/ApiError';
import { lockDepartments } from '@/lib/db/lockDepartments';
import { getPool } from '@/lib/db/pool';
import { withTransaction } from '@/lib/db/transaction';
import { firstName } from '@/lib/firstName';
import { findDepartment } from '@/lib/repositories/departments';
import { insertAppointment } from '@/lib/repositories/patientAppointments';
import { lockPatient } from '@/lib/repositories/patients';
import { DAYS_TO_CHOOSE, listFreeDays, takeFreeTime } from '@/lib/services/booking/freeTimes';
import { refuseClash } from '@/lib/services/booking/refuseClash';
import { dateInNepal, now } from '@/lib/time/clock';
import { addDays } from '@/lib/time/dates';

/** The days and times that can be booked in a clinic. */
export async function listBookingDays({ departmentId }) {
  const time = now().getTime();
  const clinic = await findClinic(getPool(), departmentId);
  const days = await listFreeDays(getPool(), searchForBooking(clinic.id, time), time);
  return { days: days.map(({ date, times }) => ({ date, times })) };
}

/** Books a time for someone in the account. The doctor is the one on booking duty that day. */
export function bookTime({ accountId }, { patientId, departmentId, startsAt }) {
  const time = now().getTime();
  return withTransaction(async (db) => {
    const patient = await lockPatient(db, patientId);
    if (patient?.accountId !== accountId) {
      throw new ApiError(404, 'not_found', 'We could not find this person.');
    }
    const clinic = await findClinic(db, departmentId);
    await lockDepartments(db, [clinic.id]);

    await refuseClash(db, { patient, clinic, startsAt, isNewBooking: true }, time);
    const stationId = await takeFreeTime(db, searchForBooking(clinic.id, time), startsAt, time);
    const id = await insertAppointment(db, {
      patientId,
      stationId,
      startsAt,
      kind: 'booking',
    });
    return {
      id,
      patientName: firstName(patient.name),
      departmentName: clinic.name,
      startsAt,
    };
  });
}

/** Bookings begin tomorrow. Someone who wants to come today takes a number. */
export function searchForBooking(departmentId, time) {
  const fromDate = addDays(dateInNepal(time), 1);
  return { departmentId, fromDate, dayCount: DAYS_TO_CHOOSE };
}

async function findClinic(db, departmentId) {
  const clinic = await findDepartment(db, departmentId);
  if (clinic?.kind !== 'clinic') {
    throw new ApiError(404, 'not_found', 'We could not find this department.');
  }
  return clinic;
}
