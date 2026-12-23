import { minutesUntilTurn } from '@/lib/algorithms/leastWork';
import { readDepartmentLine } from '@/lib/repositories/departmentLine';
import { now } from '@/lib/time/clock';

/**
 * Minutes until the turn of a patient at a desk, or null when no desk is open.
 * `stop` comes from findOpenStop.
 */
export async function findWait(db, stop) {
  if (stop.status !== 'waiting') return 0;
  const time = now().getTime();
  const { stations } = await readDepartmentLine(db, stop.departmentId, time);
  const station = stations.find(({ id }) => id === stop.stationId);
  const patient = station?.waiting.find(({ id }) => id === stop.id);
  if (!patient) return null;

  const others = station.waiting.filter((other) => other !== patient);
  return minutesUntilTurn(patient, { ...station, waiting: others }, time);
}
