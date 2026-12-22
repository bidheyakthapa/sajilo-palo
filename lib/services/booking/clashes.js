import { ApiError } from '@/lib/api/ApiError';
import { MINUTE } from '@/lib/algorithms/rules';
import { firstName } from '@/lib/firstName';
import { findVisitsOfPatient } from '@/lib/repositories/patientAppointments';
import { dateInNepal, formatShortDate, formatTime } from '@/lib/time/clock';

/*
 * A patient's own visits that are in the way of a new time. The page shows them before a time
 * is chosen, and the save checks them again. `visit` is { patient, clinic, exceptId }.
 */

/** Adds `clashes` to each day: the times the patient cannot take, each with the reason. */
export async function addClashes(db, days, visit, time) {
  const ownVisits = await findOwnVisits(db, visit, time);
  return days.map((day) => ({ ...day, clashes: findClashesOn(day, ownVisits, visit) }));
}

/**
 * Stops the action if the patient cannot take this time. With `isNewBooking` it also refuses
 * while another booking in the clinic is still to come, so nobody can hold many times that
 * others need. Lock the patient first, because the other visit can be in any department.
 */
export async function refuseClash(db, { startsAt, isNewBooking = false, ...visit }, time) {
  const ownVisits = await findOwnVisits(db, visit, time);
  const openBooking = ownVisits.find(
    ({ kind, status, departmentId }) =>
      kind === 'booking' && status === 'booked' && departmentId === visit.clinic.id,
  );
  const clash = findClash(ownVisits, visit.clinic, startsAt) ?? (isNewBooking && openBooking);
  if (clash) throw new ApiError(409, 'already_booked', describeClash(clash, visit.patient));
}

function findOwnVisits(db, { patient, exceptId }, time) {
  return findVisitsOfPatient(db, { patientId: patient.id, today: dateInNepal(time), exceptId });
}

function findClashesOn({ times }, ownVisits, { patient, clinic }) {
  const clashes = {};
  for (const startsAt of times) {
    const clash = findClash(ownVisits, clinic, startsAt);
    if (clash) clashes[startsAt.toISOString()] = describeClash(clash, patient);
  }
  return clashes;
}

/** Nobody can be in two places at once, and check-in uses only one visit in a clinic each day. */
function findClash(ownVisits, clinic, startsAt) {
  const endsAt = startsAt.getTime() + clinic.slotMinutes * MINUTE;
  return ownVisits.find((other) => {
    const overlaps = startsAt < other.endsAt && other.startsAt < endsAt;
    const isSameClinicAndDay =
      other.status === 'booked' &&
      other.departmentId === clinic.id &&
      dateInNepal(other.startsAt) === dateInNepal(startsAt);
    return overlaps || isSameClinicAndDay;
  });
}

function describeClash({ startsAt, departmentName }, { name }) {
  const when = `${formatShortDate(startsAt)} at ${formatTime(startsAt)}`;
  return `${firstName(name)} already has a time in ${departmentName}, on ${when}.`;
}
