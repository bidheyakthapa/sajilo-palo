import { startStop } from '@/lib/repositories/stopChanges';
import { atStation, findStopOnScreen } from '@/lib/services/queue/atStation';
import { expectChange } from '@/lib/services/queue/expectChange';

/** The called patient is in the room. The visit is timed from now, so walking does not count. */
export function startVisit(user, stopId) {
  return atStation(user, async (db, station, time) => {
    const stop = await findStopOnScreen(db, station, stopId);
    expectChange(await startStop(db, stop.id, time));
  });
}
