import { listFreeTimes } from '@/lib/algorithms/freeTimes';
import { findDoctorDays } from '@/lib/repositories/doctorDays';
import { dateInNepal } from '@/lib/time/clock';

const DAYS_TO_SEARCH = 60;

/**
 * The days that still have a free time, the nearest first, as { date, stationId, times }.
 * Give a `stationId` for one doctor, or a `departmentId` for the doctors on booking duty.
 * To save one of these times, lock the clinic first and ask again.
 * @param {string} search.fromDate The first day to look at, such as '2026-12-29'
 * @param {number} time The time now in milliseconds
 */
export async function listFreeDays(db, search, time) {
  const today = dateInNepal(time);
  const days = await findDoctorDays(db, { dayCount: DAYS_TO_SEARCH, ...search, today });
  return days
    .map((day) => ({
      date: day.date,
      stationId: day.stationId,
      times: listFreeTimes(day, time).map((freeTime) => new Date(freeTime)),
    }))
    .filter(({ times }) => times.length > 0);
}

/** A doctor's first free time on or after a day, or null if there is none in 60 days. */
export async function findFirstFreeTime(db, stationId, fromDate, time) {
  const [firstDay] = await listFreeDays(db, { stationId, fromDate }, time);
  return firstDay?.times[0] ?? null;
}
