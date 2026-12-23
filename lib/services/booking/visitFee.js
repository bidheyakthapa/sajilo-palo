import { findCoveringFee } from '@/lib/algorithms/ticketCover';
import { dateInNepal, formatShortDate } from '@/lib/time/clock';

/*
 * The one answer to "is this visit free?". The pages, booking and check-in all ask here, so they
 * can never disagree. A `visit` has { kind, staysFree, fees }, and where they are known also
 * { ticketFee, startsAt, isDoctorAway, isAfterReport }. `fees` are described in ticketCover.js.
 */

/** Whether a visit costs nothing on a day. */
export function isFreeOn(date, visit) {
  const { ticketFee, isAfterReport } = visit;
  if (ticketFee === 0 || isAfterReport || keepsFree(visit)) return true;
  return findFeeFor(date, visit) !== null;
}

/** What a visit costs on a day, in rupees. */
export function feeOn(date, visit) {
  return isFreeOn(date, visit) ? 0 : visit.ticketFee;
}

/**
 * Whether a visit is free on any new day. It has that promise already, or it gets it now: it was
 * free, and moves because the doctor is away, which is not the patient's choice.
 */
export function keepsFree(visit) {
  const { startsAt, isDoctorAway, staysFree } = visit;
  if (staysFree) return true;
  return Boolean(isDoctorAway) && findFeeFor(dateInNepal(startsAt), visit) !== null;
}

/** The earlier fee that pays for a visit on a day, or null. */
export function findFeeFor(date, { kind, fees, ticketId }) {
  return findCoveringFee(fees, { date, isFollowUp: kind === 'follow_up', ticketId });
}

/** The fee in words, such as 'Free with your last ticket'. */
export function describeFee(date, visit, freeDays) {
  const { kind, ticketFee, isAfterReport, fees } = visit;
  if (isFreeOn(date, visit)) {
    if (isAfterReport) return 'Free, for your report';
    return ticketFee === 0 ? 'Free' : 'Free with your last ticket';
  }
  const hasRunOut = kind === 'follow_up' && !fees.some(({ coversUntil }) => coversUntil >= date);
  return `Rs ${ticketFee}, ${hasRunOut ? `after your ${freeDays} free days` : 'pay when you come'}`;
}

/** The same for a booking whose day is not chosen yet. `firstDate` is the first possible day. */
export function describeBookingFee(firstDate, visit) {
  if (visit.ticketFee === 0) return 'Free';
  const fee = findFeeFor(firstDate, visit);
  if (!fee) return `Rs ${visit.ticketFee}, pay when you come`;
  const [, day, month] = formatShortDate(fee.coversUntil).split(' ');
  return `Free until ${day} ${month}, then Rs ${visit.ticketFee}`;
}
