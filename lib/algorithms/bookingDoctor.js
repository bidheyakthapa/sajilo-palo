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
