import { getPool } from '@/lib/db/pool';
import { firstName } from '@/lib/firstName';
import { findPastVisits } from '@/lib/repositories/visitHistory';
import { listUpcoming } from '@/lib/services/booking/listUpcoming';

/** The Visits page of an account: what is booked, and the visits before. */
export async function listVisits(user) {
  const past = await findPastVisits(getPool(), user.accountId);
  return {
    upcoming: await listUpcoming(user),
    past: past.map((visit) => ({ ...visit, patientName: firstName(visit.patientName) })),
  };
}
