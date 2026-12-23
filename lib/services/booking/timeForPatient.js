import { findDepartment } from '@/lib/repositories/departments';
import { addClashes } from '@/lib/services/booking/clashes';
import { listFreeDays } from '@/lib/services/booking/freeTimes';
import { dateInNepal } from '@/lib/time/clock';
import { lastDayToPlan } from '@/lib/time/planAhead';

/**
 * The first time on a day or later when the doctor is free and the patient has no other visit,
 * or null. It looks no further than one year from today.
 * `search` is { patient, stationId, departmentId, fromDate, exceptId }. `patient` has id and
 * name, and `exceptId` is a visit that this one would replace, or null.
 */
export async function findTimeForPatient(db, search, time) {
  return (await findVisitForPatient(db, search, time))?.startsAt ?? null;
}

/**
 * The same as { stationId, startsAt }. When `search.stationId` is null, it looks at the doctors
 * of the department who take the bookings.
 */
export async function findVisitForPatient(db, search, time) {
  const lastDay = lastDayToPlan(dateInNepal(time));
  for (const { date, stationId, times, clashes } of await listDaysForPatient(db, search, time)) {
    if (date > lastDay) return null;
    const startsAt = times.find((free) => !clashes[free.toISOString()]);
    if (startsAt) return { stationId, startsAt };
  }
  return null;
}

/** The doctor's free days, each with the times that clash with another visit, and why. */
export async function listDaysForPatient(db, search, time) {
  const { patient, stationId, departmentId, fromDate, exceptId = null } = search;
  const clinic = await findDepartment(db, departmentId);
  const whose = stationId === null ? { departmentId } : { stationId };
  const free = { ...whose, fromDate, exceptAppointmentId: exceptId };
  const days = await listFreeDays(db, free, time);
  return addClashes(db, days, { patient, clinic, exceptId }, time);
}
