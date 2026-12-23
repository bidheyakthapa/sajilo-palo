const NEXT_PLACES = {
  clinic: 'Then to the doctor',
  lab: 'Then to the lab',
  pharmacy: 'Then to the pharmacy',
};

/**
 * Where a patient goes after paying: 'clinic', 'lab' or 'pharmacy'.
 * `payments` comes from findDuePayments. Someone who pays for a test and medicine together
 * goes to the lab first.
 */
export function placeAfterPaying(payments) {
  const reasons = payments.map(({ reason }) => reason);
  if (reasons.includes('ticket')) return 'clinic';
  return reasons.includes('lab') ? 'lab' : 'pharmacy';
}

/** The fee of a clinic among these payments, or undefined. */
export function findTicketFee(payments) {
  return payments.find(({ reason }) => reason === 'ticket');
}

/** The words for the payment window. Only the ticket has a price, so `amount` may be null. */
export function describePayments(payments) {
  const fee = findTicketFee(payments);
  return {
    collectFor: payments.map(nameOfPayment).join(' and '),
    short: payments.map(shortNameOfPayment).join(', '),
    amount: fee?.amount ?? null,
    then: NEXT_PLACES[placeAfterPaying(payments)],
  };
}

function nameOfPayment({ reason, departmentName }, index) {
  if (reason === 'ticket') return `${departmentName} ticket`;
  const name = shortNameOfPayment({ reason });
  return index === 0 ? name : name.toLowerCase();
}

function shortNameOfPayment({ reason }) {
  if (reason === 'ticket') return 'Ticket';
  return reason === 'lab' ? 'Lab test' : 'Medicine';
}
