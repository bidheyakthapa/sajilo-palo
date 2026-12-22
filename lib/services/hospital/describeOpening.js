import { formatClock } from '@/lib/time/formatHours';
import { WEEKDAYS } from '@/lib/time/weekdays';

/**
 * The top of the hospital page, such as 'Open until 5:00' and 'Closed on Saturday'.
 * The hospital is open on the days when at least one doctor works.
 */
export function describeOpening({ clinics, doctors, clock }) {
  const starts = doctors.map(({ startsAt }) => startsAt).filter((startsAt) => startsAt !== null);
  const closesAt = clinics.map((clinic) => clinic.closesAt).sort().at(-1);
  return { title: describeNow(starts.sort()[0], closesAt, clock), closedOn: findClosedDays(doctors) };
}

function describeNow(opensAt, closesAt, clock) {
  if (!opensAt) return 'Closed today';
  if (clock < opensAt) return `Opens at ${formatClock(opensAt)}`;
  return clock < closesAt ? `Open until ${formatClock(closesAt)}` : 'Closed now';
}

function findClosedDays(doctors) {
  const openDays = new Set(doctors.flatMap(({ weekdays }) => weekdays));
  const closedDays = WEEKDAYS.filter((name, weekday) => !openDays.has(weekday));
  return closedDays.length > 0 ? `Closed on ${closedDays.join(' and ')}` : 'Open every day';
}
