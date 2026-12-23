import { ApiError } from '@/lib/api/ApiError';
import { firstName } from '@/lib/firstName';
import { findOtherDoctors } from '@/lib/repositories/schedules';
import { searchForBooking } from '@/lib/services/booking/bookTime';
import { addClashes, refuseClash } from '@/lib/services/booking/clashes';
import { DAYS_TO_CHOOSE, listFreeDays, takeFreeTime } from '@/lib/services/booking/freeTimes';
import { feeOn } from '@/lib/services/booking/visitFee';
import { dateInNepal } from '@/lib/time/clock';
import { yearNote } from '@/lib/time/planAhead';

/*
 * Choosing a time for a visit that has its own doctor: moving an appointment, or coming back
 * for a report. A `visit` here is what findAppointment returns. One for a report has no `id`.
 */

/**
 * What the page needs to choose a new time: the free days with the fee of each, and the doctors
 * the patient may choose from. The first of these is their own.
 */
export async function listTimesOfVisit(db, visit, doctorId, time) {
  const doctors = await findAllowedDoctors(db, visit);
  const doctor = pickDoctor(doctors, doctorId);
  const days = await listFreeDays(db, searchForVisit(visit, doctor.id, time), time);
  const daysWithFee = days.map(({ date, times }) => ({ date, times, fee: feeOn(date, visit) }));
  const shownDays = await addClashes(db, daysWithFee, describeOwner(visit), time);
  const isFollowUp = visit.kind === 'follow_up';
  return {
    patientName: firstName(visit.patientName),
    departmentName: visit.departmentName,
    startsAt: visit.startsAt ?? null,
    yearNote: visit.startsAt ? yearNote(visit.startsAt, dateInNepal(time)) : '',
    // A booking is for whoever is on duty, so its doctor is not named.
    doctorName: isFollowUp ? doctor.name : null,
    awayDoctorName: isFollowUp && visit.isDoctorAway ? visit.doctorName : null,
    doctorId: doctor.id,
    doctors: isFollowUp ? doctors : [],
    ...findFirstTimeToday(shownDays, time),
    days: shownDays,
  };
}

/** For someone who is at the hospital now. Without a time, `whyNotToday` says what is wrong. */
function findFirstTimeToday([firstDay], time) {
  const isToday = firstDay?.date === dateInNepal(time);
  const clashOf = (startsAt) => firstDay.clashes[startsAt.toISOString()];
  const firstTimeToday = (isToday && firstDay.times.find((startsAt) => !clashOf(startsAt))) || null;
  if (firstTimeToday) return { firstTimeToday, whyNotToday: null };

  const clash = isToday ? clashOf(firstDay.times[0]) : null;
  return {
    firstTimeToday,
    whyNotToday: clash ?? 'No free time is left today. Please pick another day.',
  };
}

/** Checks the chosen time and returns the id of its doctor. Lock the patient and clinic first. */
export async function takeTimeForVisit(db, visit, { startsAt, doctorId }, time) {
  const doctor = pickDoctor(await findAllowedDoctors(db, visit), doctorId);
  await refuseClash(db, { ...describeOwner(visit), startsAt }, time);
  return takeFreeTime(db, searchForVisit(visit, doctor.id, time), startsAt, time);
}

function describeOwner({ id, patientId, patientName, ...visit }) {
  return {
    patient: { id: patientId, name: patientName },
    clinic: { id: visit.departmentId, name: visit.departmentName, slotMinutes: visit.slotMinutes },
    exceptId: id,
  };
}

/** A follow-up stays with its own doctor. Only when that doctor is away may someone else see it. */
async function findAllowedDoctors(db, visit) {
  const ownDoctor = { id: visit.stationId, name: visit.doctorName };
  if (visit.kind !== 'follow_up' || !visit.isDoctorAway) return [ownDoctor];
  return [ownDoctor, ...(await findOtherDoctors(db, visit))];
}

function pickDoctor(doctors, doctorId = doctors[0].id) {
  const doctor = doctors.find(({ id }) => id === doctorId);
  if (doctor) return doctor;
  const message = 'You can choose another doctor only when your own doctor is away.';
  throw new ApiError(409, 'doctor_not_allowed', message);
}

function searchForVisit(visit, stationId, time) {
  const exceptAppointmentId = visit.id;
  if (visit.kind === 'booking') {
    return { ...searchForBooking(visit.departmentId, time), exceptAppointmentId };
  }
  const fromDate = dateInNepal(time);
  return { stationId, fromDate, dayCount: DAYS_TO_CHOOSE, exceptAppointmentId };
}
