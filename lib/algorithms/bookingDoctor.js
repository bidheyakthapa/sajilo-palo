import { isOnLeave, toMinutes } from '@/lib/algorithms/bookedVisits';

/**
 * The one doctor of a department who takes the bookings on one day. That is the usual doctor. If
 * they are away, the doctor who works longest that day takes over, because that gives the most
 * times to book. If equal, the lower id. Without this, nobody could book on that day.
 * @param {object[]} doctors Every doctor of the department, on that day
 * @param {number} doctors[].id
 * @param {boolean} doctors[].isUsual The admin chose them for this weekday
 * @param {boolean} doctors[].isAtWork They work on this day and are not on leave
 * @param {number|null} doctors[].startsAt
 * @param {number|null} doctors[].endsAt
 * @returns {number|null} The doctor's id. Null when the admin chose nobody, or nobody is at work
 */
export function chooseBookingDoctor(doctors) {
  const usual = doctors.find(({ isUsual }) => isUsual);
  if (!usual) return null;
  if (usual.isAtWork) return usual.id;

  const [standIn] = doctors
    .filter(({ isAtWork }) => isAtWork)
    .toSorted((a, b) => b.endsAt - b.startsAt - (a.endsAt - a.startsAt) || a.id - b.id);
  return standIn?.id ?? null;
}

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
