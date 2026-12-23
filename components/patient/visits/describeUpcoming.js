import { sayDoctorsAreAway } from '@/lib/sayDoctorsAreAway';
import { formatDate, formatTime, formatWeekday } from '@/lib/time/clock';

/** The title of a row, such as 'Mohan, Thursday at 10:30'. */
export function titleOf({ patientName, startsAt, isToday }) {
  const day = isToday ? 'today' : formatWeekday(startsAt);
  return `${patientName}, ${day} at ${formatTime(startsAt)}`;
}

/** The small text of a row, such as 'Eye, 24 December, Room 7'. */
export function detailOf(appointment) {
  const { departmentName, doctorName, roomName, startsAt, isDoctorAway, isReportMissing } = appointment;
  const date = `${formatDate(startsAt)}${appointment.yearNote}`;
  if (isDoctorAway) return sayWhoIsAway(appointment);
  const note = isReportMissing ? 'report not ready' : null;
  const parts = [doctorName ?? departmentName, date, roomName, note];
  return parts.filter((part) => part !== null).join(', ');
}

/** Says that a doctor is away, but never why. */
export function sayWhoIsAway({ doctorName, departmentName }) {
  const away = doctorName ? `${doctorName} is away at that time` : sayDoctorsAreAway(departmentName);
  return `${away}. Please pick another time.`;
}
