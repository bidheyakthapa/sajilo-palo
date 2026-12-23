import { ApiError } from '@/lib/api/ApiError';
import { insertAppointment } from '@/lib/repositories/patientAppointments';
import { findTimeForPatient, listDaysForPatient } from '@/lib/services/booking/timeForPatient';
import { dateInNepal, formatDayAndDate, formatTime } from '@/lib/time/clock';
import { lastDayToPlan, yearNote } from '@/lib/time/planAhead';

/**
 * Books the time that a screen showed, with the same doctor. If someone took it meanwhile, or
 * the patient has another visit then, nothing is booked and the message says the new first time.
 * Lock the patient and the clinic first. `followUp` has patient { id, name }, stationId,
 * departmentId, startsAt and fromConsultationId. With `staysFree` it never costs a fee.
 * Returns the id of the appointment.
 */
export async function bookFollowUp(db, followUp, time) {
  const { patient, stationId, fromConsultationId, staysFree } = followUp;
  const startsAt = new Date(followUp.startsAt);
  const today = dateInNepal(time);
  const date = dateInNepal(startsAt);
  if (date > lastDayToPlan(today)) throw dateTooFar();

  const search = { ...followUp, fromDate: date };
  const [day] = await listDaysForPatient(db, search, time);
  const isFree = day?.times.some((free) => free.getTime() === startsAt.getTime());
  const clash = day?.clashes[startsAt.toISOString()];
  if (!isFree || clash) {
    const describe = (moment) => describeTime(moment, today);
    const problem = clash ?? `${describe(startsAt)} was just taken.`;
    const newTime = await findTimeForPatient(db, search, time);
    throw timeTaken(problem, newTime && describe(newTime));
  }
  const visit = { patientId: patient.id, stationId, startsAt, kind: 'follow_up' };
  return insertAppointment(db, { ...visit, fromConsultationId, staysFree });
}

export function dateTooFar() {
  const message = 'Pick a day within one year.';
  return new ApiError(400, 'date_too_far', message, { followUpAt: message });
}

function timeTaken(problem, newTime) {
  const next = newTime
    ? `The first free time is now ${newTime}.`
    : 'We found no other free time.';
  const message = `${problem} ${next}`;
  return new ApiError(409, 'time_taken', message, { followUpAt: message });
}

function describeTime(time, today) {
  return `${formatDayAndDate(time)}${yearNote(time, today)}, ${formatTime(time)}`;
}
