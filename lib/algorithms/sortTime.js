import { MINUTE, STARTING_RULES } from './rules.js';

/**
 * The time that decides a patient's place in a doctor's line. The earliest goes first.
 * @param {import('./types.js').Arrival} arrival
 * @param {import('./types.js').Rules} [rules]
 * @returns {number}
 */
export function calculateSortTime(arrival, rules = STARTING_RULES) {
  const time = isOnTimeForAppointment(arrival, rules) ? arrival.appointmentAt : arrival.arrivedAt;
  return hasHeadStart(arrival) ? time - headStart(rules) : time;
}

/**
 * The same for a payment, lab or pharmacy desk, where only priority matters.
 * Nobody is ever due there, and anyone can move to a free desk.
 * @param {number} joinedAt When they joined the desk's line
 * @param {boolean} isPriority
 * @param {import('./types.js').Rules} [rules]
 * @returns {number}
 */
export function calculateDeskSortTime(joinedAt, isPriority, rules = STARTING_RULES) {
  return isPriority ? joinedAt - headStart(rules) : joinedAt;
}

/**
 * The time from which a patient goes before everyone who is not due.
 * Only appointments that were on time have one.
 * @param {import('./types.js').Arrival} arrival
 * @param {import('./types.js').Rules} [rules]
 * @returns {number|null}
 */
export function calculateDueAt(arrival, rules = STARTING_RULES) {
  return isOnTimeForAppointment(arrival, rules) ? arrival.appointmentAt : null;
}

/**
 * Whether someone who comes now loses their appointment time. It counts whole minutes, as a
 * clock shows them: for 10:45, all of 10:55 is still on time and 10:56 is late.
 * @param {number} appointmentAt
 * @param {number} now
 * @param {import('./types.js').Rules} [rules]
 * @returns {boolean}
 */
export function isTooLate(appointmentAt, now, rules = STARTING_RULES) {
  return Math.floor((now - appointmentAt) / MINUTE) > rules.lateAfterMinutes;
}

/**
 * There is only one head start. A patient with two reasons for it still gets one.
 * @param {import('./types.js').Arrival} arrival
 * @returns {boolean}
 */
export function hasHeadStart(arrival) {
  return arrival.isPriority || arrival.kind === 'lab_return' || arrival.kind === 'transfer';
}

const KIND_AFTER_PUT_BACK = { lab_return: 'follow_up', transfer: 'walk_in' };

/**
 * How a patient counts after two missed calls, when reception puts them back. Their visit starts
 * again at that moment, without an appointment time and without a head start from the lab or a
 * transfer. A lab return still needs the same doctor and little time, just like a follow-up.
 * @param {import('./types.js').Arrival} arrival
 * @param {number} putBackAt
 * @returns {import('./types.js').Arrival}
 */
export function startAgain(arrival, putBackAt) {
  const kind = KIND_AFTER_PUT_BACK[arrival.kind] ?? arrival.kind;
  return { ...arrival, kind, arrivedAt: putBackAt, appointmentAt: null };
}

/**
 * Only walk-ins can move to another doctor. A booking that came late counts as
 * a walk-in, but a late follow-up still needs their own doctor.
 * @param {import('./types.js').Arrival} arrival
 * @param {import('./types.js').Rules} [rules]
 * @returns {boolean}
 */
export function canMoveToAnotherDoctor(arrival, rules = STARTING_RULES) {
  const isLateBooking = arrival.kind === 'booking' && !isOnTimeForAppointment(arrival, rules);
  return arrival.kind === 'walk_in' || isLateBooking;
}

/**
 * The new sort time when reception checks a priority card after the patient has
 * joined a line. It starts from their current place, so a missed call still counts.
 * @param {number} sortTime
 * @param {boolean} alreadyHasHeadStart
 * @param {import('./types.js').Rules} [rules]
 * @returns {number}
 */
export function addLateHeadStart(sortTime, alreadyHasHeadStart, rules = STARTING_RULES) {
  return alreadyHasHeadStart ? sortTime : sortTime - headStart(rules);
}

/**
 * The sort time when reception finds that a card was marked by mistake.
 * @param {number} sortTime
 * @param {import('./types.js').Rules} [rules]
 * @returns {number}
 */
export function takeBackHeadStart(sortTime, rules = STARTING_RULES) {
  return sortTime + headStart(rules);
}

function headStart({ headStartMinutes }) {
  return headStartMinutes * MINUTE;
}

function isOnTimeForAppointment({ kind, arrivedAt, appointmentAt }, rules) {
  if (kind !== 'booking' && kind !== 'follow_up') return false;
  // Someone who missed their turn comes back without an appointment time.
  if (appointmentAt === null) return false;
  return !isTooLate(appointmentAt, arrivedAt, rules);
}
