import { HEAD_START_MINUTES, LATE_AFTER_MINUTES, MINUTE } from './rules.js';

/**
 * The time that decides a patient's place in the line. The earliest goes first.
 * @param {import('./types.js').Arrival} arrival
 * @returns {number}
 */
export function calculateSortTime(arrival) {
  const time = isOnTimeForAppointment(arrival) ? arrival.appointmentAt : arrival.arrivedAt;
  return hasHeadStart(arrival) ? time - HEAD_START_MINUTES * MINUTE : time;
}

/**
 * The time from which a patient goes before everyone who is not due.
 * Only appointments that were on time have one.
 * @param {import('./types.js').Arrival} arrival
 * @returns {number|null}
 */
export function calculateDueAt(arrival) {
  return isOnTimeForAppointment(arrival) ? arrival.appointmentAt : null;
}

/**
 * There is only one head start. A patient with two reasons for it still gets one.
 * @param {import('./types.js').Arrival} arrival
 * @returns {boolean}
 */
export function hasHeadStart(arrival) {
  return arrival.isPriority || arrival.kind === 'lab_return' || arrival.kind === 'transfer';
}

/**
 * Only walk-ins can move to another doctor. A booking that came late counts as
 * a walk-in, but a late follow-up still needs their own doctor.
 * @param {import('./types.js').Arrival} arrival
 * @returns {boolean}
 */
export function canMoveToAnotherDoctor(arrival) {
  const isLateBooking = arrival.kind === 'booking' && !isOnTimeForAppointment(arrival);
  return arrival.kind === 'walk_in' || isLateBooking;
}

function isOnTimeForAppointment({ kind, arrivedAt, appointmentAt }) {
  if (kind !== 'booking' && kind !== 'follow_up') return false;
  return arrivedAt <= appointmentAt + LATE_AFTER_MINUTES * MINUTE;
}
