import { presenceOf } from '@/lib/services/hospital/presenceOf';
import { formatClock } from '@/lib/time/formatHours';
import { WEEKDAYS } from '@/lib/time/weekdays';

/**
 * The top of the hospital page, such as 'Open until 5:00' and 'Closed on Saturday'.
 * The hospital is open while at least one doctor is here. A doctor who is away does not count,
 * and once every doctor has gone home it is closed. If the next one only comes later today, it
 * opens then. It closes when the last of today's doctors goes home, so nobody comes for nothing.
 */
export function describeOpening({ doctors, clock }) {
  return { title: describeNow(doctors, clock), closedOn: findClosedDays(doctors) };
}

function describeNow(doctors, clock) {
  const whoIs = (presence) => doctors.filter((doctor) => presenceOf(doctor, clock) === presence);
  const [here, coming] = [whoIs('here'), whoIs('coming')];
  if (here.length > 0) {
    const closesAt = [...here, ...coming].map(({ endsAt }) => endsAt).sort().at(-1);
    return `Open until ${formatClock(closesAt)}`;
  }
  const [opensAt] = coming.map(({ startsAt }) => startsAt).sort();
  if (opensAt) return `Opens at ${formatClock(opensAt)}`;
  const nobodyWorks = whoIs('on_leave').length + whoIs('day_off').length === doctors.length;
  return nobodyWorks ? 'Closed today' : 'Closed now';
}

function findClosedDays(doctors) {
  const openDays = new Set(doctors.flatMap(({ weekdays }) => weekdays));
  const closedDays = WEEKDAYS.filter((name, weekday) => !openDays.has(weekday));
  return closedDays.length > 0 ? `Closed on ${closedDays.join(' and ')}` : 'Open every day';
}
