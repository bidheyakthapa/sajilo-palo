import { formatDate, formatTime, formatWeekday } from '@/lib/time/clock';

/** The title of a row, such as 'Mohan, Thursday at 10:30'. */
export function titleOf({ patientName, startsAt, isToday }) {
  const day = isToday ? 'today' : formatWeekday(startsAt);
  return `${patientName}, ${day} at ${formatTime(startsAt)}`;
}

/** The small text of a row, such as 'Eye, 24 December, Room 7'. */
export function detailOf(appointment) {
  const { departmentName, doctorName, roomName, startsAt, isDoctorAway, isReportMissing } = appointment;
  if (isDoctorAway) return sayWhoIsAway(appointment);
  const note = isReportMissing ? 'report not ready' : null;
  const parts = [doctorName ?? departmentName, formatDate(startsAt), roomName, note];
  return parts.filter((part) => part !== null).join(', ');
}

/** Says that a doctor is away, but never why. */
export function sayWhoIsAway({ doctorName, departmentName }) {
  const who = doctorName ? `${doctorName} is` : `The ${departmentName} doctors are`;
  return `${who} away at that time. Please pick another time.`;
}
