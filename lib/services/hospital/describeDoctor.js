import { presenceOf } from '@/lib/services/hospital/presenceOf';
import { formatDate } from '@/lib/time/clock';
import { formatClock } from '@/lib/time/formatHours';
import { describeWeekdays } from '@/lib/time/weekdays';

const WORDS = {
  on_leave: 'Away',
  left_early: 'Away',
  day_off: 'Not today',
  here: 'Here',
  gone_home: 'Gone home',
};

/**
 * One doctor on the hospital page. `clock` is the time now, such as '10:41:00'.
 * Patients see that a doctor is away and when they are back, but never why.
 */
export function describeDoctor(doctor, clock) {
  const presence = presenceOf(doctor, clock);
  const isBackLater = doctor.isOnLeave && doctor.nextDay !== null;
  return {
    id: doctor.id,
    name: doctor.name,
    detail: isBackLater ? `Back on ${formatDate(doctor.nextDay)}` : describeWeekdays(doctor.weekdays),
    status: describeStatus(presence, doctor.startsAt),
    isHere: presence === 'here',
  };
}

function describeStatus(presence, startsAt) {
  return presence === 'coming' ? `From ${formatClock(startsAt)}` : WORDS[presence];
}
