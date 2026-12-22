import { getPool } from '@/lib/db/pool';
import { findReportProgress } from '@/lib/repositories/reportProgress';
import { findTicketsWithReports } from '@/lib/repositories/returnVisits';

/**
 * Everyone whose report is ready and who has no time to come back yet. Reception sees the name
 * and the number, but not which test it was.
 */
export async function listReadyReports({ search }) {
  const db = getPool();
  const tickets = await findTicketsWithReports(db, search);
  const reports = await Promise.all(tickets.map((ticket) => findReportProgress(db, ticket.ticketId)));
  return tickets.filter((ticket, index) => reports[index]?.missingCount === 0);
}
