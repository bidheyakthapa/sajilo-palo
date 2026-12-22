import { ApiError } from '@/lib/api/ApiError';
import { getPool } from '@/lib/db/pool';
import { findFirstFreeTime } from '@/lib/services/booking/freeTimes';
import { dateInNepal, now } from '@/lib/time/clock';

/** The time that "Come back in" would book: the doctor's first free one on a date or later. */
export async function findFreeTimeOfDoctor({ stationId }, fromDate) {
  const time = now().getTime();
  if (fromDate <= dateInNepal(time)) {
    throw new ApiError(400, 'date_too_early', 'Pick a day after today.');
  }
  return { startsAt: await findFirstFreeTime(getPool(), stationId, fromDate, time) };
}
