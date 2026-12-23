import { ApiError } from '@/lib/api/ApiError';
import { listFreeTimes } from '@/lib/algorithms/freeTimes';
import { findDoctorDays } from '@/lib/repositories/doctorDays';
import { keepBookingDoctors } from '@/lib/services/booking/bookingDoctors';
import { dateInNepal } from '@/lib/time/clock';

const DAYS_TO_SEARCH = 60;

/** How far ahead a patient can choose a time. */
export const DAYS_TO_CHOOSE = 30;

/**
 * The days that still have a free time, the nearest first, as { date, stationId, times }.
 * Give a `stationId` for one doctor, or a `departmentId` for the doctors on booking duty.
 * To save one of these times, lock the clinic first and ask again.
 * @param {string} search.fromDate The first day to look at, such as '2026-12-29'
 * @param {number} time The time now in milliseconds
 */
export async function listFreeDays(db, search, time) {
  const today = dateInNepal(time);
  const allDays = await findDoctorDays(db, { dayCount: DAYS_TO_SEARCH, ...search, today });
  const days = search.departmentId ? await keepBookingDoctors(db, allDays, search, time) : allDays;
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

/**
 * Checks that a time is still free, and returns the id of the doctor who has it.
 * Lock the clinic first, so that nobody can take the time before it is saved. `search` must be
 * the same as for the list on the page, so a patient can only take a time that it can show.
 */
export async function takeFreeTime(db, search, startsAt, time) {
  const days = await listFreeDays(db, search, time);
  const day = days.find(({ date }) => date === dateInNepal(startsAt));
  if (!day) throw new ApiError(409, 'day_full', 'This day is full. Please pick another.');

  const isFree = day.times.some((freeTime) => freeTime.getTime() === startsAt.getTime());
  if (!isFree) {
    throw new ApiError(409, 'time_taken', 'That time was just taken. Please pick another.');
  }
  return day.stationId;
}
