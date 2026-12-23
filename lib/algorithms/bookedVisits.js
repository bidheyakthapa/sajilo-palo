import { weekdayOf } from '@/lib/time/dates';

/**
 * A doctor's plan, as the admin sets it. Dates are text such as '2026-12-29' and times are text
 * such as '10:00', so two of them can be compared as they are.
 * @typedef {object} DoctorPlan
 * @property {number} id
 * @property {{ weekday: number, startsAt: string, endsAt: string }[]} days
 * @property {{ startsAt: string, minutes: number }[]} breaks
 * @property {{ fromDate: string, toDate: string }[]} leaves
 * @property {string|null} [wentHomeOn] Today's date, once the doctor has left for today
 */

/**
 * A visit that is booked but has not happened yet.
 * @typedef {object} BookedVisit
 * @property {number} doctorId
 * @property {'booking'|'follow_up'} kind
 * @property {string} date
 * @property {string} clock Such as '11:00'
 */

/**
 * Counts the booked visits of a department that a change touches. A follow-up needs its own
 * doctor. A booking is for any doctor of the department who is at work at that time.
 * @param {BookedVisit[]} visits
 * @param {DoctorPlan[]} before Every doctor of the department
 * @param {DoctorPlan[]} after The same doctors after the change
 * @returns {{ lost: number, otherDoctor: number, inBreak: number }} Visits that lose their time,
 *   that go to another doctor at the same time, and that now fall in a break
 */
export function countChangedVisits(visits, before, after) {
  const count = { lost: 0, otherDoctor: 0, inBreak: 0 };
  for (const visit of visits) {
    const [ownBefore, ownAfter] = [before, after].map((plans) => findOwnDoctor(visit, plans));
    const hadOwnDoctor = isAtWork(ownBefore, visit);

    if (isAtWork(ownAfter, visit)) {
      if (isInBreak(ownAfter, visit) && !isInBreak(ownBefore, visit)) count.inBreak += 1;
    } else if (!canBeSeen(visit, after)) {
      if (canBeSeen(visit, before)) count.lost += 1;
    } else if (hadOwnDoctor) {
      count.otherDoctor += 1;
    }
  }
  return count;
}

/** Whether a doctor works at one moment, given as { date, clock }. */
export function isAtWork({ days, leaves, wentHomeOn }, { date, clock }) {
  const day = days.find(({ weekday }) => weekday === weekdayOf(date));
  if (!day || isOnLeave(leaves, date) || wentHomeOn === date) return false;
  return day.startsAt <= clock && clock < day.endsAt;
}

export function isOnLeave(leaves, date) {
  return leaves.some(({ fromDate, toDate }) => fromDate <= date && date <= toDate);
}

/** Whether the doctor with whom a visit is booked is there at that time. */
export function hasOwnDoctor(visit, plans) {
  const doctor = findOwnDoctor(visit, plans);
  return doctor !== undefined && isAtWork(doctor, visit);
}

function findOwnDoctor({ doctorId }, plans) {
  return plans.find(({ id }) => id === doctorId);
}

/**
 * Whether a booked visit can take place. If not, the patient is asked to pick another time. The
 * admin's question, the patient's phone and check-in all use this one rule.
 * @param {BookedVisit} visit
 * @param {DoctorPlan[]} plans Every doctor of the department
 */
export function canBeSeen(visit, plans) {
  if (hasOwnDoctor(visit, plans)) return true;
  return visit.kind === 'booking' && plans.some((doctor) => isAtWork(doctor, visit));
}

function isInBreak({ breaks }, { clock }) {
  const time = toMinutes(clock);
  return breaks.some(({ startsAt, minutes }) => {
    const start = toMinutes(startsAt);
    return start <= time && time < start + minutes;
  });
}

/** '11:30' gives 690, the minutes since midnight. */
export function toMinutes(clock) {
  const [hours, minutes] = clock.split(':').map(Number);
  return hours * 60 + minutes;
}
