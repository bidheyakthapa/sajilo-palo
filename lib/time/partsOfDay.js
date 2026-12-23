import { clockInNepal } from '@/lib/time/clock';

const NOON = '12:00:00';

/**
 * Splits the free times of a day into its parts, as { name, times }. A part without a time is
 * left out, so a day with one free time has one part.
 */
export function splitDay(times) {
  const isMorning = (time) => clockInNepal(time) < NOON;
  return [
    { name: 'Morning', times: times.filter(isMorning) },
    { name: 'Afternoon', times: times.filter((time) => !isMorning(time)) },
  ].filter((part) => part.times.length > 0);
}
