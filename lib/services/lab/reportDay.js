import { ApiError } from '@/lib/api/ApiError';
import { addDays } from '@/lib/time/dates';
import { dateInNepal } from '@/lib/time/clock';

const MOST_DAYS = 30;

/** The last day that the lab can choose for a report. */
export function lastReportDay(today) {
  return addDays(today, MOST_DAYS);
}

/** Refuses a day that is too early or too late. `field` is its name in the form that was sent. */
export function checkReportDay(expectedOn, time, field = 'expectedOn') {
  const today = dateInNepal(time);
  if (expectedOn >= today && expectedOn <= lastReportDay(today)) return;
  const message = `Choose a day from today to ${MOST_DAYS} days from now.`;
  throw new ApiError(400, 'wrong_day', message, { [field]: message });
}
