import { dateInNepal } from '@/lib/time/clock';
import { addDays } from '@/lib/time/dates';

// With one wrong key in the year, a visit would be 100 years away.
const MOST_DAYS_AHEAD = 365;
const COMING_DAYS = 180;

/** The last day for a return visit or a doctor's leave. `today` is such as '2026-12-22'. */
export function lastDayToPlan(today) {
  return addDays(today, MOST_DAYS_AHEAD);
}

/**
 * What to write after the date of a visit: ' 2027' when it is more than 180 days ahead, and
 * nothing before that. So a date without a year is always the next one with that name.
 */
export function yearNote(time, today) {
  const date = dateInNepal(time);
  return date > addDays(today, COMING_DAYS) ? ` ${date.slice(0, 4)}` : '';
}
