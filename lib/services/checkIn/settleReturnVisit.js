import { findEarlierTicket, settleReportTicket } from '@/lib/repositories/returnVisits';

/**
 * Call it after a ticket with an appointment was opened, closed or missed. If the patient came
 * back for a report, the old ticket then says whether their next visit is still free.
 * `appointmentId` is null for a walk-in.
 */
export async function settleReturnVisit(db, appointmentId) {
  const earlier = appointmentId === null ? null : await findEarlierTicket(db, appointmentId);
  if (earlier) await settleReportTicket(db, earlier.id);
}
