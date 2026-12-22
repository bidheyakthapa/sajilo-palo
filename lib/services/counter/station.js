import { callStopAgain } from '@/lib/repositories/stopChanges';
import { atStation, findStopOnScreen } from '@/lib/services/queue/atStation';
import { callNext, callNextUnlessAway } from '@/lib/services/queue/callNext';
import { expectChange } from '@/lib/services/queue/expectChange';
import { handleMissedCall } from '@/lib/services/queue/missedCall';

/*
 * The buttons that every station has: doctors, payment windows, the lab and the pharmacy.
 * `stopId` is the patient that the screen shows.
 */

/** Calls the next patient. `hasCalled` is false when nobody is waiting. */
export function callNextAtStation(user) {
  return atStation(user, async (db, station, time) => {
    const stopId = await callNext(db, station, time);
    return { hasCalled: stopId !== null };
  });
}

/** Calls the same patient again. */
export function callAgainAtStation(user, stopId) {
  return atStation(user, async (db, station, time) => {
    const stop = await findStopOnScreen(db, station, stopId);
    expectChange(await callStopAgain(db, stop.id, time));
  });
}

/**
 * The patient did not come. Moves them back or out of the line, and calls someone else.
 * If nobody else is waiting, `hasCalled` is false. Calling the same patient again at once would
 * make two quick presses count as two missed calls.
 */
export function didNotComeAtStation(user, stopId) {
  return atStation(user, async (db, station, time) => {
    const stop = await findStopOnScreen(db, station, stopId);
    await handleMissedCall(db, stop, time);
    const nextStopId = await callNextUnlessAway(db, station, time, stop.id);
    return { hasCalled: nextStopId !== null };
  });
}
