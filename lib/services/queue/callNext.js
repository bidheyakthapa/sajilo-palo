import { ApiError } from '@/lib/api/ApiError';
import { pickNextPatient, pickPatientToTake } from '@/lib/algorithms/pickNext';
import { readDepartmentLine } from '@/lib/repositories/departmentLine';
import { callStop } from '@/lib/repositories/stopChanges';
import { findCurrentStop } from '@/lib/repositories/stopDetails';
import { moveStop } from '@/lib/repositories/stops';
import { expectChange } from '@/lib/services/queue/expectChange';

/**
 * Calls the next patient to a station and returns the stop's id, or null if nobody is waiting.
 * It looks in the station's own line first. If that is empty, it takes someone who can move
 * from another line. `stopIdToSkip` is someone who was just called and did not come.
 * Lock the department first.
 */
export async function callNext(db, station, time, stopIdToSkip = null) {
  if (station.status !== 'open') {
    const message = 'You are on a break. Press I am back before you call someone.';
    throw new ApiError(409, 'on_a_break', message);
  }
  await refuseSecondPatient(db, station);

  const line = await readDepartmentLine(db, station.departmentId, time);
  const own = line.stations.find(({ id }) => id === station.id);
  const others = line.stations.filter((other) => other !== own);

  // People with no station are in everyone's line. Otherwise, those who come after them and
  // get a station at once would always go first.
  const everyoneHere = [...own.waiting, ...line.withoutStation];
  const ownLine = inJoiningOrder(everyoneHere.filter(({ id }) => id !== stopIdToSkip));
  const waitingElsewhere = inJoiningOrder(others.flatMap(({ waiting }) => waiting));
  const next = pickNextPatient(ownLine, time) ?? pickPatientToTake(waitingElsewhere, time);
  if (next === null) return null;

  if (!own.waiting.includes(next)) expectChange(await moveStop(db, next.id, station.id));
  expectChange(await callStop(db, next.id, time));
  return next.id;
}

async function refuseSecondPatient(db, station) {
  const current = await findCurrentStop(db, station.id);
  if (current) throw new ApiError(409, 'finish_first', `Finish with ${current.code} first.`);
}

// The queue rules let whoever joined first win when two sort times are equal.
function inJoiningOrder(patients) {
  return patients.sort((a, b) => a.id - b.id);
}
