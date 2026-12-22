import { dateInNepal } from '@/lib/time/clock';

/**
 * What a visit costs on a day, in rupees. A follow-up is free while an earlier fee still covers
 * it, and always when the patient comes back for a report that took days.
 * Check-in uses the same rule. This one says it before the patient comes.
 */
export function feeOn(date, visit) {
  const { kind, ticketFee, isAfterReport } = visit;
  const isFree = isAfterReport || isCovered(date, visit) || staysFree(visit);
  return kind === 'follow_up' && isFree ? 0 : ticketFee;
}

/**
 * Whether a visit stays free on any new day. The doctor is away, so it is not the patient's
 * choice to move it. A visit that had to be paid for anyway does not become free.
 */
export function staysFree(visit) {
  const { kind, startsAt, isDoctorAway } = visit;
  return kind === 'follow_up' && isDoctorAway && isCovered(dateInNepal(startsAt), visit);
}

function isCovered(date, { coveredUntil }) {
  return coveredUntil !== null && coveredUntil >= date;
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
