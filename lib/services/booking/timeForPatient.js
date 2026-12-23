import { findDepartment } from '@/lib/repositories/departments';
import { addClashes } from '@/lib/services/booking/clashes';
import { listFreeDays } from '@/lib/services/booking/freeTimes';

/**
 * The first time on a day or later when the doctor is free and the patient has no other visit,
 * or null. `search` is { patient, stationId, departmentId, fromDate, exceptId }. `patient` has
 * id and name, and `exceptId` is a visit that this one would replace, or null.
 */
export async function findTimeForPatient(db, search, time) {
  for (const { times, clashes } of await listDaysForPatient(db, search, time)) {
    const first = times.find((free) => !clashes[free.toISOString()]);
    if (first) return first;
  }
  return null;
}

/** The doctor's free days, each with the times that clash with another visit, and why. */
export async function listDaysForPatient(db, search, time) {
  const { patient, stationId, departmentId, fromDate, exceptId = null } = search;
  const clinic = await findDepartment(db, departmentId);
  const free = { stationId, fromDate, exceptAppointmentId: exceptId };
  const days = await listFreeDays(db, free, time);
  return addClashes(db, days, { patient, clinic, exceptId }, time);
}
