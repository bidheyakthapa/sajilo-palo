import { ApiError } from '@/lib/api/ApiError';
import { getPool } from '@/lib/db/pool';
import { findReturnVisit } from '@/lib/repositories/appointments';
import { findCurrentStop } from '@/lib/repositories/stopDetails';
import { findTimeForPatient } from '@/lib/services/booking/timeForPatient';
import { dateInNepal, now } from '@/lib/time/clock';

/**
 * The time that "Come back in" would book: the first one on a date or later when the doctor is
 * free and the patient has no other visit. A return visit that this patient has already does not
 * count, because it would be replaced.
 */
export async function findFreeTimeOfDoctor({ stationId }, fromDate) {
  const db = getPool();
  const time = now().getTime();
  if (fromDate <= dateInNepal(time)) {
    throw new ApiError(400, 'date_too_early', 'Pick a day after today.');
  }
  const stop = await findCurrentStop(db, stationId);
  if (!stop) throw new ApiError(409, 'no_patient', 'There is no patient on the screen.');
  const booked = await findReturnVisit(db, stop);
  const patient = { id: stop.patientId, name: stop.patientName };
  const { departmentId } = stop;
  const search = { patient, stationId, departmentId, fromDate, exceptId: booked?.id ?? null };
  return { startsAt: await findTimeForPatient(db, search, time) };
}
