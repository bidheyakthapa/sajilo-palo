import { chooseStation, isStillHere } from '@/lib/algorithms/leastWork';
import { readDepartmentLine } from '@/lib/repositories/departmentLine';
import { moveStop } from '@/lib/repositories/stops';
import { expectChange } from '@/lib/services/queue/expectChange';

/**
 * Finds a new station for everyone who can move and is waiting at one that has just closed.
 * If no other station is open, or every other doctor has gone home, they wait without a station.
 * Then the next one who presses Call next takes them.
 * Lock the department and close the station first.
 */
export async function moveLineAway(db, { id, departmentId }, time) {
  const { stations } = await readDepartmentLine(db, departmentId, time);
  const closed = stations.find((station) => station.id === id);
  const choices = stations.filter((station) => isStillHere(station, time));

  for (const patient of closed.waiting.filter(({ canMove }) => canMove)) {
    const station = chooseStation(patient, choices, time, { canRunLate: true });
    expectChange(await moveStop(db, patient.id, station?.id ?? null));
    // The next choice must count this patient too.
    station?.waiting.push(patient);
  }
}
