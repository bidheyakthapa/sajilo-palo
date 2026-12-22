import { MINUTE } from '@/lib/algorithms/rules';
import { listTurns } from '@/lib/services/queue/listTurns';

/**
 * When a waiting patient should see the doctor, as { from, to }. `line` comes from
 * readDepartmentLine, and `stop` is where they wait. For now it is one time, the
 * total from Least-Work-Left, so `to` is null. The waiting-time simulation will give both ends
 * of a range. The phone already shows either.
 */
export function estimateTurn(line, stop, time) {
  const { minutes } = listTurns(line, stop.stationId, time).find(({ id }) => id === stop.id);
  return { from: new Date(time + minutes * MINUTE), to: null };
}
