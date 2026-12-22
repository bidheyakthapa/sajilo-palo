import { MINUTE } from '@/lib/algorithms/rules';
import { listTurns } from '@/lib/services/queue/stationLine';

/**
 * When a waiting patient should see the doctor, as { from, to }. For now it is one time, the
 * total from Least-Work-Left, so `to` is null. The waiting-time simulation will give both ends
 * of a range. The phone already shows either.
 */
export function estimateTurn(station, stopId, time) {
  const { minutes } = listTurns(station, time).find(({ id }) => id === stopId);
  return { from: new Date(time + minutes * MINUTE), to: null };
}
