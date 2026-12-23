import { getPool } from '@/lib/db/pool';
import { firstName } from '@/lib/firstName';
import { findReportProgress } from '@/lib/repositories/reportProgress';
import { findPastVisits } from '@/lib/repositories/visitHistory';
import { listUpcoming } from '@/lib/services/booking/listUpcoming';
import { describeAdvice, PLAIN_TITLE } from '@/lib/services/visits/describeAdvice';
import { now } from '@/lib/time/clock';
import { startOfUndoTime } from '@/lib/undoTime';

/** The Visits page of an account: what is booked, and the visits before. */
export async function listVisits(user) {
  const search = { accountId: user.accountId, savedBefore: startOfUndoTime(now()) };
  const past = await findPastVisits(getPool(), search);
  return { upcoming: await listUpcoming(user), past: await Promise.all(past.map(describePast)) };
}

async function describePast({ summary, patientName, ...visit }) {
  const { title } = describeAdvice([summary]);
  return {
    ...visit,
    patientName: firstName(patientName),
    title: title === PLAIN_TITLE ? null : title,
    report: visit.status === 'waiting_report' ? await describeReport(visit.id) : null,
  };
}

async function describeReport(ticketId) {
  const progress = await findReportProgress(getPool(), ticketId);
  return progress?.missingCount === 0 ? 'ready' : 'missing';
}
