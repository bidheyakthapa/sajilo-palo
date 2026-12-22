import { ApiError } from '@/lib/api/ApiError';
import { firstName } from '@/lib/firstName';
import { findBookedInDepartment } from '@/lib/repositories/patientAppointments';
import { dateInNepal, formatShortDate, formatTime } from '@/lib/time/clock';

/**
 * Stops someone from having two appointments in a clinic on one day, because check-in uses only
 * the first. With `isNewBooking` it also refuses while another booking is still to come, so
 * nobody can hold many times that others need.
 */
export async function refuseClash(db, visit, time) {
  const { patient, clinic, startsAt, isNewBooking = false, exceptId = null } = visit;
  const booked = await findBookedInDepartment(db, {
    patientId: patient.id,
    departmentId: clinic.id,
    today: dateInNepal(time),
    exceptId,
  });
  const clash = booked.find(
    (other) =>
      dateInNepal(other.startsAt) === dateInNepal(startsAt) ||
      (isNewBooking && other.kind === 'booking'),
  );
  if (!clash) return;

  const when = `${formatShortDate(clash.startsAt)} at ${formatTime(clash.startsAt)}`;
  const message = `${firstName(patient.name)} already has a time in ${clinic.name}, on ${when}.`;
  throw new ApiError(409, 'already_booked', message);
}
