/**
 * What a visit costs on a day, in rupees. A follow-up is free while an earlier fee still covers
 * it, and always when the patient comes back for a report that took days.
 * Check-in uses the same rule. This one says it before the patient comes.
 */
export function feeOn(date, { kind, ticketFee, coveredUntil, isAfterReport }) {
  const isCovered = coveredUntil !== null && coveredUntil >= date;
  const isFree = kind === 'follow_up' && (isAfterReport || isCovered);
  return isFree ? 0 : ticketFee;
}

/** The fee in words, such as 'Free with your last ticket'. */
export function describeFee(date, visit, freeDays) {
  const fee = feeOn(date, visit);
  if (fee > 0) {
    const when = visit.kind === 'follow_up' ? `after your ${freeDays} free days` : 'pay when you come';
    return `Rs ${fee}, ${when}`;
  }
  if (visit.isAfterReport) return 'Free, because your report took days';
  return visit.ticketFee === 0 ? 'Free' : 'Free with your last ticket';
}
