import { chooseBookingDoctor } from '@/lib/algorithms/bookingDoctor';
import { isOnLeave, toMinutes } from '@/lib/algorithms/bookedVisits';

/**
 * Who takes the bookings of a department on one day, worked out from the plans of its doctors.
 * `usualId` is the doctor that the admin chose for this weekday, or null. Without a `date`, leave
 * does not count, so the answer is for that weekday in general.
 */
export function bookingDoctorOn(plans, usualId, { weekday, date = null }) {
  if (usualId === null) return null;
  const doctors = plans.map(({ id, days, leaves }) => {
    const day = days.find((each) => each.weekday === weekday);
    const isAway = date !== null && isOnLeave(leaves, date);
    return {
      id,
      isUsual: id === usualId,
      isAtWork: Boolean(day) && !isAway,
      startsAt: day ? toMinutes(day.startsAt) : null,
      endsAt: day ? toMinutes(day.endsAt) : null,
    };
  });

  // A doctor who has just moved to another department is no longer in the list.
  if (!doctors.some(({ isUsual }) => isUsual)) {
    doctors.push({ id: usualId, isUsual: true, isAtWork: false, startsAt: null, endsAt: null });
  }
  return chooseBookingDoctor(doctors);
}
