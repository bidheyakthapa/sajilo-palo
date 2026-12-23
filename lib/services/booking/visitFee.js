import { dateInNepal } from '@/lib/time/clock';

/**
 * What a visit costs on a day, in rupees. A follow-up is free while an earlier fee still covers
 * it, and always when the patient comes back for a report that took days.
 * Check-in uses the same rule. This one says it before the patient comes.
 */
export function feeOn(date, visit) {
  const { kind, ticketFee, isAfterReport } = visit;
  const isFree = isAfterReport || isCovered(date, visit) || keepsFree(visit);
  return kind === 'follow_up' && isFree ? 0 : ticketFee;
}

/**
 * Whether a visit is free on any new day. It has that promise already, or it gets it now: it was
 * free, and moves because the doctor is away, which is not the patient's choice.
 */
export function keepsFree(visit) {
  const { kind, startsAt, isDoctorAway, staysFree } = visit;
  if (staysFree) return true;
  return kind === 'follow_up' && isDoctorAway && isCovered(dateInNepal(startsAt), visit);
}

function isCovered(date, { coveredUntil }) {
  return coveredUntil !== null && coveredUntil >= date;
}

/** An earlier fee never covers a booking, because it can only be on a later day. */
export function describeBookingFee({ ticketFee }) {
  return ticketFee === 0 ? 'Free' : `Rs ${ticketFee}, pay when you come`;
}

/** The fee in words, such as 'Free with your last ticket'. */
export function describeFee(date, visit, freeDays) {
  if (visit.kind === 'booking') return describeBookingFee(visit);
  const fee = feeOn(date, visit);
  if (fee > 0) return `Rs ${fee}, after your ${freeDays} free days`;
  if (visit.isAfterReport) return 'Free, because your report took days';
  return visit.ticketFee === 0 ? 'Free' : 'Free with your last ticket';
}
