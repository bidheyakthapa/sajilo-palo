import { ApiError } from '@/lib/api/ApiError';
import { listFreeTimes } from '@/lib/algorithms/freeTimes';
import { findTakenTimes } from '@/lib/repositories/appointments';
import { findDepartment } from '@/lib/repositories/departments';
import { findPlannedBreaks } from '@/lib/repositories/stations';
import { findWorkingDays } from '@/lib/repositories/workingDays';
import { dateInNepal, formatDayAndDate, formatTime, todayInNepal } from '@/lib/time/clock';

const DAYS_TO_LOOK_AHEAD = 60;

/**
 * The first free appointment with a doctor on a date or later, in milliseconds.
 * It is null when nothing is free in the next 60 days. `station` has `id` and `departmentId`.
 */
export async function findFirstFreeTime(db, station, fromDate) {
  if (fromDate <= todayInNepal()) refuseDate();
  const days = await findWorkingDays(db, station.id, { fromDate, dayCount: DAYS_TO_LOOK_AHEAD });
  for (const day of days) {
    const [first] = await findFreeTimesOn(db, station, day);
    if (first !== undefined) return first;
  }
  return null;
}

/** Stops the action if a time is no longer free. Lock the doctor's department first. */
export async function expectFreeTime(db, station, startsAt) {
  const time = new Date(startsAt).getTime();
  const fromDate = dateInNepal(time);
  if (fromDate <= todayInNepal()) refuseDate();
  const [day] = await findWorkingDays(db, station.id, { fromDate, dayCount: 1 });
  const freeTimes = day ? await findFreeTimesOn(db, station, day) : [];
  if (freeTimes.includes(time)) return;

  const message = `${formatDayAndDate(time)}, ${formatTime(time)} was just taken. Please choose again.`;
  throw new ApiError(409, 'time_taken', message, { followUpAt: message });
}

async function findFreeTimesOn(db, { id, departmentId }, { date, startsAt, endsAt }) {
  const { slotMinutes, dailyLimit } = await findDepartment(db, departmentId);
  const breaks = (await findPlannedBreaks(db, departmentId, date))
    .filter(({ stationId }) => stationId === id)
    .map((planned) => ({
      startsAt: planned.startsAt.getTime(),
      endsAt: planned.endsAt.getTime(),
    }));
  const taken = (await findTakenTimes(db, id, date)).map((time) => time.getTime());
  return listFreeTimes({
    startsAt: startsAt.getTime(),
    endsAt: endsAt.getTime(),
    slotMinutes,
    dailyLimit,
    breaks,
    taken,
  });
}

function refuseDate() {
  const message = 'Pick a day after today.';
  throw new ApiError(400, 'date_too_early', message, { followUpAt: message });
}
