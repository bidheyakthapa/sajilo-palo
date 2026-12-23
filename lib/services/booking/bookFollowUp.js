import { ApiError } from '@/lib/api/ApiError';
import { insertAppointment } from '@/lib/repositories/patientAppointments';
import { listFreeDays } from '@/lib/services/booking/freeTimes';
import { dateInNepal, formatDayAndDate, formatTime } from '@/lib/time/clock';

/**
 * Books the time that a screen showed, with the same doctor. If someone took it meanwhile,
 * nothing is booked and the message says the new first time. Lock the clinic first.
 * `followUp` has patientId, stationId, startsAt and fromConsultationId. With `staysFree` it never
 * costs a fee.
 */
export async function bookFollowUp(db, followUp, time) {
  const wanted = new Date(followUp.startsAt).getTime();
  const search = { stationId: followUp.stationId, fromDate: dateInNepal(wanted) };
  const [firstDay] = await listFreeDays(db, search, time);
  const isFree = firstDay?.times.some((free) => free.getTime() === wanted);
  if (!isFree) throw timeTaken(wanted, firstDay?.times[0]);
  await insertAppointment(db, { ...followUp, startsAt: new Date(wanted), kind: 'follow_up' });
}

function timeTaken(wanted, newTime) {
  const next = newTime
    ? `The first free time is now ${describe(newTime)}.`
    : 'There is no other free time in the next 60 days.';
  const message = `${describe(wanted)} was just taken. ${next}`;
  return new ApiError(409, 'time_taken', message, { followUpAt: message });
}

function describe(time) {
  return `${formatDayAndDate(time)}, ${formatTime(time)}`;
}
