import { getPool } from '@/lib/db/pool';
import { findUpcomingAppointments } from '@/lib/repositories/patientAppointments';
import { describeAppointment } from '@/lib/services/booking/describeAppointment';
import { now, todayInNepal } from '@/lib/time/clock';
import { startOfUndoTime } from '@/lib/undoTime';

/** Everything that the family has booked from today on, the nearest first. */
export async function listUpcoming({ accountId }) {
  const db = getPool();
  const search = { accountId, today: todayInNepal(), savedBefore: startOfUndoTime(now()) };
  const appointments = await findUpcomingAppointments(db, search);
  return Promise.all(appointments.map((appointment) => describeAppointment(db, appointment)));
}
