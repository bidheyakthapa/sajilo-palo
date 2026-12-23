export { addDays, weekdayOf } from '@/lib/time/dates';

const MINUTE = 60 * 1000;

/** '2026-12-22' and '10:45' give that moment in Nepal. */
export function timeInNepal(date, clock) {
  return new Date(`${date}T${clock}:00+05:45`);
}

export function minutesBefore(time, minutes) {
  return new Date(time.getTime() - minutes * MINUTE);
}
