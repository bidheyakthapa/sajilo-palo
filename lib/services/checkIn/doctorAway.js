import { canBeSeen, hasOwnDoctor } from '@/lib/algorithms/bookedVisits';
import { findDoctorPlans } from '@/lib/repositories/doctorPlans';
import { findBookingDoctors } from '@/lib/services/booking/bookingDoctors';
import { dateInNepal, momentInNepal } from '@/lib/time/clock';

/**
 * Says whether someone has a follow-up today with a doctor who is not there at that time. A person
 * must then choose another doctor or another day. A booking is for any doctor, so it is never away.
 */
export async function isOwnDoctorAway(db, { kind, doctorId, departmentId, startsAt }, time) {
  if (kind !== 'follow_up') return false;
  const plans = await findDoctorPlans(db, { today: dateInNepal(time), departmentId });
  return !canBeSeen({ doctorId, kind, ...momentInNepal(startsAt) }, plans);
}

/**
 * The doctor whose line someone with an appointment joins, or null when any doctor will do. That
 * is their own doctor. When that one is not there, a booking goes to whoever takes the bookings
 * today. `visit` has the same fields as above.
 */
export async function findDoctorOfVisit(db, { kind, doctorId, departmentId, startsAt }, time) {
  if (doctorId === null) return null;
  const today = dateInNepal(time);
  const plans = await findDoctorPlans(db, { today, departmentId });
  const visit = { doctorId, kind, ...momentInNepal(startsAt) };
  if (hasOwnDoctor(visit, plans)) return doctorId;
  if (kind !== 'booking') return null;

  const standInId = (await findBookingDoctors(db, departmentId, plans))(today);
  return hasOwnDoctor({ ...visit, doctorId: standInId }, plans) ? standInId : null;
}
