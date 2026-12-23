import { ApiError } from '@/lib/api/ApiError';
import { lockDepartments } from '@/lib/db/lockDepartments';
import { withTransaction } from '@/lib/db/transaction';
import { findStation } from '@/lib/repositories/stations';
import { findCurrentStop } from '@/lib/repositories/stopDetails';
import { expectChange } from '@/lib/services/queue/expectChange';
import { refuseBlocked } from '@/lib/services/refuseBlocked';
import { now } from '@/lib/time/clock';

/**
 * Runs an action of the person who works at a station, after locking its department.
 * `work` receives the transaction, the station and the time in milliseconds.
 * If the patient may go on to another department, `findMoreDepartments` returns its id in a list.
 */
export function atStation(user, work, findMoreDepartments = async () => []) {
  const time = now().getTime();
  return withTransaction(async (db) => {
    const { departmentId } = await findOwnStation(db, user);
    await lockDepartments(db, [departmentId, ...(await findMoreDepartments(db))]);
    await refuseBlocked(db, user.staffId);
    // Read it again, because it may have changed while we waited for the lock.
    return work(db, await findOwnStation(db, user), time);
  });
}

/** The station where someone works now. Desk staff must choose a desk first. */
export async function findOwnStation(db, { stationId, staffId }) {
  const station = await findStation(db, stationId);
  if (station?.staffId !== staffId) {
    throw new ApiError(409, 'no_desk', 'Choose your desk first.');
  }
  return station;
}

/**
 * The patient at a station. The screen sends the stop that it shows. If a button is pressed
 * twice, the second press must not count for the next patient.
 */
export async function findStopOnScreen(db, station, stopId) {
  const stop = await findCurrentStop(db, station.id);
  expectChange(stop?.id === stopId);
  return stop;
}
