/**
 * A ticket fee that a patient has paid in a department, or that was marked "No charge".
 * Dates are text such as '2026-12-29'.
 * @typedef {object} PaidFee
 * @property {number} id
 * @property {number} ticketId The ticket on which it was paid
 * @property {string} coversUntil Its last free day
 * @property {string|null} seenOn The day when a doctor of the department first saw the patient
 *   after it was paid. Null while no doctor has
 * @property {boolean} isKept It waits for one visit on another day, which costs nothing
 */

/**
 * The fee that pays for a visit on a day, or null when the visit costs a new ticket.
 * One fee pays for one first visit. It stays good until its last free day if no doctor saw the
 * patient. After the visit, only follow-ups are free until the same day. Coming again on the very
 * day of the visit costs nothing either.
 * @param {PaidFee[]} fees All of the patient's fees in the department
 * @param {{ date: string, isFollowUp: boolean, ticketId?: number }} visit
 * @returns {PaidFee|null}
 */
export function findCoveringFee(fees, { date, isFollowUp, ticketId }) {
  const covering = fees.filter((fee) => {
    const isUsed = fee.seenOn !== null && fee.seenOn < date;
    return !fee.isKept && fee.coversUntil >= date && (isFollowUp || !isUsed);
  });
  // A fee that is used already comes before one that can still pay for another first visit.
  return (
    covering.find((fee) => fee.ticketId === ticketId) ??
    covering.find((fee) => fee.seenOn !== null) ??
    covering[0] ??
    null
  );
}
