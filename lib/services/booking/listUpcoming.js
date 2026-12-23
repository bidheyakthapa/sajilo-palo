import { getPool } from '@/lib/db/pool';
import { findUpcomingAppointments } from '@/lib/repositories/patientAppointments';
import { describeAppointment } from '@/lib/services/booking/describeAppointment';
import { todayInNepal } from '@/lib/time/clock';

/** Everything that the family has booked from today on, the nearest first. */
export async function listUpcoming({ accountId }) {
  const db = getPool();
  const appointments = await findUpcomingAppointments(db, { accountId, today: todayInNepal() });
  return Promise.all(appointments.map((appointment) => describeAppointment(db, appointment)));
}
