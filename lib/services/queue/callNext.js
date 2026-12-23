import { ApiError } from '@/lib/api/ApiError';
import { pickNextPatient, pickPatientToTake } from '@/lib/algorithms/pickNext';
import { readDepartmentLine } from '@/lib/repositories/departmentLine';
import { callStop } from '@/lib/repositories/stopChanges';
import { findCurrentStop } from '@/lib/repositories/stopDetails';
import { isOnLeave } from '@/lib/repositories/stations';
import { moveStop } from '@/lib/repositories/stops';
import { expectChange } from '@/lib/services/queue/expectChange';
import { dateInNepal } from '@/lib/time/clock';
import { findOwnLine, inJoiningOrder } from '@/lib/services/queue/ownLine';

/**
 * Calls the next patient to a station and returns the stop's id, or null if nobody is called.
 * That happens when nobody is waiting, on a break, and when the doctor is on leave. Calling is often the
 * second half of an action, and a break must not undo the first half.
 * It looks in the station's own line first. If that is empty, it takes someone who can move
 * from another line. `stopIdToSkip` is someone who was just called and did not come.
 * Lock the department first.
 */
export async function callNext(db, station, time, stopIdToSkip = null) {
  if (station.status !== 'open' || (await isOnLeave(db, station.id, dateInNepal(time))))
    return null;
  await refuseSecondPatient(db, station);

  const line = await readDepartmentLine(db, station.departmentId, time);
  const ownLine = findOwnLine(line, station.id).filter(({ id }) => id !== stopIdToSkip);
  const others = line.stations.filter(({ id }) => id !== station.id);
  const waitingElsewhere = inJoiningOrder(others.flatMap(({ waiting }) => waiting));
  const next = pickNextPatient(ownLine, time) ?? pickPatientToTake(waitingElsewhere, time);
  if (next === null) return null;

  // Also for their own patients, because it writes down where each one waited before this call.
  expectChange(await moveStop(db, next.id, station.id));
  expectChange(await callStop(db, next.id, time));
  return next.id;
}

async function refuseSecondPatient(db, station) {
  const current = await findCurrentStop(db, station.id);
  if (current) throw new ApiError(409, 'finish_first', `Finish with ${current.code} first.`);
}
