import { ApiError } from '@/lib/api/ApiError';
import { isOnLeave } from '@/lib/repositories/stations';
import { callStopAgain } from '@/lib/repositories/stopChanges';
import { atStation, findStopOnScreen } from '@/lib/services/queue/atStation';
import { callNext } from '@/lib/services/queue/callNext';
import { expectChange } from '@/lib/services/queue/expectChange';
import { handleMissedCall } from '@/lib/services/queue/missedCall';
import { dateInNepal } from '@/lib/time/clock';

/*
 * The buttons that every station has: doctors, payment windows, the lab and the pharmacy.
 * `stopId` is the patient that the screen shows.
 */

const NOT_OPEN = {
  closed: 'Your line is closed for today.',
  paused: 'Your line is paused. Press I am back before you call someone.',
  break: 'You are on a break. Press I am back before you call someone.',
};

/** Calls the next patient. `hasCalled` is false when nobody is waiting. */
export function callNextAtStation(user) {
  return atStation(user, async (db, station, time) => {
    // Only this button says why. For the others, calling is just the second half.
    if (station.status !== 'open') {
      throw new ApiError(409, 'station_not_open', NOT_OPEN[station.status]);
    }
    if (await isOnLeave(db, station.id, dateInNepal(time))) {
      const message = 'You are on leave today. Ask the admin to remove the leave first.';
      throw new ApiError(409, 'on_leave', message);
    }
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
 * If nobody else is waiting, or the station is on a break, `hasCalled` is false. Calling the same
 * patient again at once would make two quick presses count as two missed calls.
 */
export function didNotComeAtStation(user, stopId) {
  return atStation(user, async (db, station, time) => {
    const stop = await findStopOnScreen(db, station, stopId);
    await handleMissedCall(db, stop, time);
    const nextStopId = await callNext(db, station, time, stop.id);
    return { hasCalled: nextStopId !== null };
  });
}
