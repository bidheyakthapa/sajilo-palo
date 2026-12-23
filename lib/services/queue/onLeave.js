import { ApiError } from '@/lib/api/ApiError';
import { findStations } from '@/lib/repositories/stations';
import { dateInNepal } from '@/lib/time/clock';

/** A doctor on leave can call nobody, so nobody may wait in their line. The admin sets leave. */
export async function refuseOnLeave(db, { id, departmentId }, time) {
  const stations = await findStations(db, departmentId, dateInNepal(time));
  if (!stations.find((station) => station.id === id).isOnLeave) return;
  const message = 'You are on leave today. Ask the admin to remove the leave first.';
  throw new ApiError(409, 'on_leave', message);
}
