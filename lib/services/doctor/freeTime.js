import { ApiError } from '@/lib/api/ApiError';
import { getPool } from '@/lib/db/pool';
import { findReturnVisit } from '@/lib/repositories/appointments';
import { findCurrentStop } from '@/lib/repositories/stopDetails';
import { listFreeDays } from '@/lib/services/booking/freeTimes';
import { dateInNepal, now } from '@/lib/time/clock';

/**
 * The time that "Come back in" would book: the doctor's first free one on a date or later. A
 * return visit that this patient has already counts as free, because it would be replaced.
 */
export async function findFreeTimeOfDoctor({ stationId }, fromDate) {
  const db = getPool();
  const time = now().getTime();
  if (fromDate <= dateInNepal(time)) {
    throw new ApiError(400, 'date_too_early', 'Pick a day after today.');
  }
  const stop = await findCurrentStop(db, stationId);
  const booked = stop && (await findReturnVisit(db, stop));
  const search = { stationId, fromDate, exceptAppointmentId: booked?.id ?? null };
  const [firstDay] = await listFreeDays(db, search, time);
  return { startsAt: firstDay?.times[0] ?? null };
}
