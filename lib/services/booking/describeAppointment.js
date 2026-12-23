import { firstName } from '@/lib/firstName';
import { findReportProgress } from '@/lib/repositories/reportProgress';
import { findSettings } from '@/lib/repositories/settings';
import { findWorkingDays } from '@/lib/repositories/schedules';
import { describeFee } from '@/lib/services/booking/visitFee';
import { dateInNepal, todayInNepal } from '@/lib/time/clock';
import { weekdayOf } from '@/lib/time/dates';
import { yearNote } from '@/lib/time/planAhead';
import { formatHours } from '@/lib/time/formatHours';

/** An appointment as the phone shows it. Only a follow-up says who the doctor is. */
export async function describeAppointment(db, appointment) {
  const { id, kind, startsAt, isDoctorAway } = appointment;
  const isFollowUp = kind === 'follow_up';
  const { free_follow_up_days: freeDays } = await findSettings(db);
  return {
    id,
    kind,
    startsAt,
    isDoctorAway,
    isToday: dateInNepal(startsAt) === todayInNepal(),
    yearNote: yearNote(startsAt, todayInNepal()),
    patientName: firstName(appointment.patientName),
    departmentName: appointment.departmentName,
    roomName: appointment.roomName,
    doctorName: isFollowUp ? appointment.doctorName : null,
    doctorWeek: isFollowUp ? await describeWeek(db, appointment) : null,
    isReportMissing: await isReportMissing(db, appointment),
    feeNote: describeFee(dateInNepal(startsAt), appointment, freeDays),
  };
}

/** A doctor can book the visit before the report is here, and the lab can take a report back. */
async function isReportMissing(db, { reportTicketId }) {
  if (reportTicketId === null) return false;
  const progress = await findReportProgress(db, reportTicketId);
  return progress !== null && progress.missingCount > 0;
}

/** The weekdays a doctor works and the hours on the day of the visit, or null if they left. */
async function describeWeek(db, { stationId, startsAt }) {
  const days = await findWorkingDays(db, stationId);
  if (days.length === 0) return null;
  const visitDay = days.find(({ weekday }) => weekday === weekdayOf(dateInNepal(startsAt)));
  return {
    weekdays: days.map(({ weekday }) => weekday),
    hours: formatHours(visitDay ?? days[0]),
  };
}
