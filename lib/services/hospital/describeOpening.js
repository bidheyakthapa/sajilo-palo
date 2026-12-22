import { formatClock } from '@/lib/time/formatHours';
import { WEEKDAYS } from '@/lib/time/weekdays';

/**
 * The top of the hospital page, such as 'Open until 5:00' and 'Closed on Saturday'.
 * The hospital is open on the days when at least one doctor works. A doctor who is away does
 * not count, and once every doctor has gone home it is closed.
 */
export function describeOpening({ clinics, doctors, clock }) {
  const closesAt = clinics.map((clinic) => clinic.closesAt).sort().at(-1);
  return { title: describeNow(doctors, closesAt, clock), closedOn: findClosedDays(doctors) };
}

function describeNow(doctors, closesAt, clock) {
  const today = doctors.filter(({ startsAt, isOnLeave }) => startsAt !== null && !isOnLeave);
  if (today.length === 0) return 'Closed today';
  if (!today.some(({ isOpen }) => isOpen)) return 'Closed now';
  const [opensAt] = today.map(({ startsAt }) => startsAt).sort();
  if (clock < opensAt) return `Opens at ${formatClock(opensAt)}`;
  return clock < closesAt ? `Open until ${formatClock(closesAt)}` : 'Closed now';
}

function findClosedDays(doctors) {
  const openDays = new Set(doctors.flatMap(({ weekdays }) => weekdays));
  const closedDays = WEEKDAYS.filter((name, weekday) => !openDays.has(weekday));
  return closedDays.length > 0 ? `Closed on ${closedDays.join(' and ')}` : 'Open every day';
}
