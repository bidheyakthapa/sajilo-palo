import { getPool } from '@/lib/db/pool';
import { findFirstFreeTime } from '@/lib/services/booking/freeTimes';
import { findOwnStation } from '@/lib/services/queue/atStation';

/** The time that "Come back in" would book: the doctor's first free one on a date or later. */
export async function findFreeTimeOfDoctor(user, fromDate) {
  const db = getPool();
  const time = await findFirstFreeTime(db, await findOwnStation(db, user), fromDate);
  return { startsAt: time === null ? null : new Date(time) };
}
