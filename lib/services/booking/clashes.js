import { ApiError } from '@/lib/api/ApiError';
import { MINUTE } from '@/lib/algorithms/rules';
import { firstName } from '@/lib/firstName';
import { findVisitsOfPatient } from '@/lib/repositories/patientAppointments';
import { findActiveCode } from '@/lib/repositories/tickets';
import { describeNumberInUse } from '@/lib/services/checkIn/describeNumberInUse';
import { dateInNepal, formatShortDate, formatTime } from '@/lib/time/clock';
import { yearNote } from '@/lib/time/planAhead';

/*
 * Why a patient cannot take a time that is free: they have another visit then, or a number in
 * the clinic today. The page shows the reason before a time is chosen, and the save checks it
 * again. `visit` is { patient, clinic, exceptId }.
 */

/** Adds `clashes` to each day: the times the patient cannot take, each with the reason. */
export async function addClashes(db, days, visit, time) {
  const plans = await findPlans(db, visit, time);
  return days.map((day) => ({ ...day, clashes: findClashesOn(day, plans, visit) }));
}

/**
 * Stops the action if the patient cannot take this time. With `isNewBooking` it also refuses
 * while another booking in the clinic is still to come, so nobody can hold many times that
 * others need. Lock the patient first, because the other visit can be in any department.
 */
export async function refuseClash(db, { startsAt, isNewBooking = false, ...visit }, time) {
  const plans = await findPlans(db, visit, time);
  const reason =
    findReason(plans, visit, startsAt) ?? (isNewBooking ? findOpenBooking(plans, visit) : null);
  if (reason) throw new ApiError(409, 'already_booked', reason);
}

async function findPlans(db, { patient, clinic, exceptId }, time) {
  const today = dateInNepal(time);
  return {
    today,
    visits: await findVisitsOfPatient(db, { patientId: patient.id, today, exceptId }),
    activeCode: await findActiveCode(db, patient.id, clinic.id),
  };
}

function findClashesOn({ times }, plans, visit) {
  const clashes = {};
  for (const startsAt of times) {
    const reason = findReason(plans, visit, startsAt);
    if (reason) clashes[startsAt.toISOString()] = reason;
  }
  return clashes;
}

function findReason({ today, visits, activeCode }, { patient, clinic }, startsAt) {
  if (activeCode && dateInNepal(startsAt) === today) {
    return describeNumberInUse(patient, clinic, activeCode);
  }
  const other = visits.find((visit) => isInTheWay(visit, clinic, startsAt));
  return other ? describeVisit(other, patient, today) : null;
}

/** Nobody can be in two places at once, and check-in uses only one visit in a clinic each day. */
function isInTheWay(other, clinic, startsAt) {
  const endsAt = startsAt.getTime() + clinic.slotMinutes * MINUTE;
  const overlaps = startsAt < other.endsAt && other.startsAt < endsAt;
  const isSameClinicAndDay =
    other.status === 'booked' &&
    other.departmentId === clinic.id &&
    dateInNepal(other.startsAt) === dateInNepal(startsAt);
  return overlaps || isSameClinicAndDay;
}

function findOpenBooking({ today, visits }, { patient, clinic }) {
  const booking = visits.find(
    ({ kind, status, departmentId }) =>
      kind === 'booking' && status === 'booked' && departmentId === clinic.id,
  );
  return booking ? describeVisit(booking, patient, today) : null;
}

function describeVisit({ startsAt, departmentName }, { name }, today) {
  const date = `${formatShortDate(startsAt)}${yearNote(startsAt, today)}`;
  const when = `${date} at ${formatTime(startsAt)}`;
  return `${firstName(name)} already has a time in ${departmentName}, on ${when}.`;
}
