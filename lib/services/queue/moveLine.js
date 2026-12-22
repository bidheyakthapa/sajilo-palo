import { chooseStation } from '@/lib/algorithms/leastWork';
import { readDepartmentLine } from '@/lib/repositories/departmentLine';
import { moveStop } from '@/lib/repositories/stops';
import { expectChange } from '@/lib/services/queue/expectChange';

/**
 * Finds a new station for everyone who can move and is waiting at one that has just closed.
 * If no other station is open, they wait for the next one that opens.
 * Lock the department and close the station first.
 */
export async function moveLineAway(db, { id, departmentId }, time) {
  const { stations } = await readDepartmentLine(db, departmentId, time);
  const closed = stations.find((station) => station.id === id);

  for (const patient of closed.waiting.filter(({ canMove }) => canMove)) {
    const station = chooseStation(patient, stations, time, { canRunLate: true });
    expectChange(await moveStop(db, patient.id, station?.id ?? null));
    // The next choice must count this patient too.
    station?.waiting.push(patient);
  }
}
