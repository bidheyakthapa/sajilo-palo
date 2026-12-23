import { formatDate } from '@/lib/time/clock';
import { formatClock } from '@/lib/time/formatHours';
import { describeWeekdays } from '@/lib/time/weekdays';

/**
 * One doctor on the hospital page. `clock` is the time now, such as '10:41:00'.
 * Patients see that a doctor is away and when they are back, but never why.
 */
export function describeDoctor(doctor, clock) {
  const status = describeStatus(doctor, clock);
  const isBackLater = doctor.isOnLeave && doctor.nextDay !== null;
  return {
    id: doctor.id,
    name: doctor.name,
    detail: isBackLater ? `Back on ${formatDate(doctor.nextDay)}` : describeWeekdays(doctor.weekdays),
    status,
    isHere: status === 'Here',
  };
}

function describeStatus(doctor, clock) {
  if (doctor.isOnLeave) return 'Away';
  if (doctor.startsAt === null) return 'Not today';
  if (!doctor.isOpen) return 'Away';
  if (clock < doctor.startsAt) return `From ${formatClock(doctor.startsAt)}`;
  return clock < doctor.endsAt ? 'Here' : 'Gone home';
}
