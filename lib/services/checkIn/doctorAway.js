import { canBeSeen, hasOwnDoctor } from '@/lib/algorithms/bookedVisits';
import { isStillHere } from '@/lib/algorithms/leastWork';
import { readDepartmentLine } from '@/lib/repositories/departmentLine';
import { findDoctorPlans } from '@/lib/repositories/doctorPlans';
import { findBookingDoctors } from '@/lib/services/booking/bookingDoctors';
import { dateInNepal, momentInNepal } from '@/lib/time/clock';

/*
 * Someone comes for a visit that is booked today. `visit` is { kind, doctorId, departmentId,
 * startsAt }. The doctor may have new hours, or the patient comes so late that everyone has gone.
 */

/**
 * Says whether the visit cannot take place as it was booked. The phone uses the same rule for the
 * booked time, canBeSeen. Here the doctor must also be in the hospital still. A follow-up needs its
 * own doctor, and a booking anyone of the department.
 * With `hasOtherDoctor`, a follow-up can see someone else today. If not, only another day is left.
 */
export async function findWhoIsAway(db, visit, time) {
  const { kind, doctorId, departmentId } = visit;
  const plans = await findDoctorPlans(db, { today: dateInNepal(time), departmentId });
  const idsHere = await findDoctorsHere(db, departmentId, time);

  const isSomeoneHere = kind === 'follow_up' ? idsHere.includes(doctorId) : idsHere.length > 0;
  const isDoctorAway = !isSomeoneHere || !canBeSeen(toBookedVisit(visit), plans);
  const hasOtherDoctor = kind === 'follow_up' && idsHere.some((id) => id !== doctorId);
  return { isDoctorAway, hasOtherDoctor };
}

/**
 * The doctor whose line someone with an appointment joins, or null when any doctor will do. That
 * is their own doctor. When that one is not there, a booking goes to whoever takes the bookings
 * today.
 */
export async function findDoctorOfVisit(db, visit, time) {
  const { kind, doctorId, departmentId } = visit;
  if (doctorId === null) return null;
  const today = dateInNepal(time);
  const plans = await findDoctorPlans(db, { today, departmentId });
  const idsHere = await findDoctorsHere(db, departmentId, time);
  const isThere = (id) =>
    idsHere.includes(id) && hasOwnDoctor({ ...toBookedVisit(visit), doctorId: id }, plans);

  if (isThere(doctorId)) return doctorId;
  if (kind !== 'booking') return null;
  const standInId = (await findBookingDoctors(db, departmentId, plans))(today);
  return isThere(standInId) ? standInId : null;
}

/**
 * Whether the doctor of a follow-up went home while the patient was at the payment window. Nobody
 * has asked this patient yet if another doctor is fine, so they stay with their own. Someone who
 * checked in after the doctor had gone was asked, and chose another.
 */
export async function hasDoctorLeftMeanwhile(db, visit, checkedInAt, time) {
  const { kind, doctorId, departmentId, startsAt } = visit;
  if (kind !== 'follow_up') return false;
  if ((await findDoctorsHere(db, departmentId, time)).includes(doctorId)) return false;
  const plans = await findDoctorPlans(db, { today: dateInNepal(time), departmentId });
  return [startsAt, checkedInAt].every((moment) =>
    hasOwnDoctor(toBookedVisit({ ...visit, startsAt: moment }), plans),
  );
}

function toBookedVisit({ kind, doctorId, startsAt }) {
  return { kind, doctorId, ...momentInNepal(startsAt) };
}

/** The ids of the doctors who can still see someone today. */
async function findDoctorsHere(db, departmentId, time) {
  const { stations } = await readDepartmentLine(db, departmentId, time);
  return stations.filter((station) => isStillHere(station, time)).map(({ id }) => id);
}
