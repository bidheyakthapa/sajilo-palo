import { toMinutes } from '@/lib/algorithms/bookedVisits';
import { WORKING_TIMES } from '@/lib/validation/admin/doctor';

// The scenarios have patients who came up to an hour ago, and lines of up to an hour.
const HOUR = 60;
const [EARLIEST, LATEST] = [WORKING_TIMES[0], WORKING_TIMES.at(-1)];

/**
 * A doctor's day that a scenario can use at `clock`, such as '16:30'. Usual hours stay as they
 * are when the doctor has begun and has two hours left. Otherwise the day becomes longer, but only
 * as far as needed, and with times that the admin can choose too: 10:00 to 14:00 becomes 10:00 to
 * 18:30 at 16:30. Only at night, before 7:00 or after 17:30, that is not enough. Then the day
 * begins at 0:00 or ends at 23:59.
 */
export function stretchDay({ startsAt, endsAt }, clock) {
  const now = toMinutes(clock);
  return {
    startsAt: toMinutes(startsAt) > now ? findEarlierStart(now) : startsAt,
    endsAt: toMinutes(endsAt) < now + 2 * HOUR ? findLaterEnd(now) : endsAt,
  };
}

function findEarlierStart(now) {
  if (now < toMinutes(EARLIEST)) return '00:00';
  return WORKING_TIMES.findLast((time) => toMinutes(time) <= now - HOUR) ?? EARLIEST;
}

function findLaterEnd(now) {
  if (now + HOUR > toMinutes(LATEST)) return '23:59';
  return WORKING_TIMES.find((time) => toMinutes(time) >= now + 2 * HOUR) ?? LATEST;
}
