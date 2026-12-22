import { ApiError } from '@/lib/api/ApiError';
import { firstName } from '@/lib/firstName';
import { findOtherDoctors } from '@/lib/repositories/schedules';
import { searchForBooking } from '@/lib/services/booking/bookTime';
import { DAYS_TO_CHOOSE, listFreeDays, takeFreeTime } from '@/lib/services/booking/freeTimes';
import { refuseClash } from '@/lib/services/booking/refuseClash';
import { feeOn } from '@/lib/services/booking/visitFee';
import { dateInNepal } from '@/lib/time/clock';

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
  const isFollowUp = visit.kind === 'follow_up';
  return {
    patientName: firstName(visit.patientName),
    departmentName: visit.departmentName,
    startsAt: visit.startsAt ?? null,
    // A booking is for whoever is on duty, so its doctor is not named.
    doctorName: isFollowUp ? doctor.name : null,
    awayDoctorName: isFollowUp && visit.isDoctorAway ? visit.doctorName : null,
    doctorId: doctor.id,
    doctors: isFollowUp ? doctors : [],
    hasTimeToday: days[0]?.date === dateInNepal(time),
    days: days.map(({ date, times }) => ({ date, times, fee: feeOn(date, visit) })),
  };
}

/** Checks the chosen time and returns the id of its doctor. Lock the clinic first. */
export async function takeTimeForVisit(db, visit, { startsAt, doctorId }, time) {
  const doctor = pickDoctor(await findAllowedDoctors(db, visit), doctorId);
  const patient = { id: visit.patientId, name: visit.patientName };
  const clinic = { id: visit.departmentId, name: visit.departmentName };
  await refuseClash(db, { patient, clinic, startsAt, exceptId: visit.id }, time);
  return takeFreeTime(db, searchForVisit(visit, doctor.id, time), startsAt, time);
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
