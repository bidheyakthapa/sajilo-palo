import { ApiError } from '@/lib/api/ApiError';
import { MINUTE } from '@/lib/algorithms/rules';
import { BREAKS } from '@/lib/breaks';
import { findAllChoices } from '@/lib/repositories/choices';
import { findSettings } from '@/lib/repositories/settings';
import { changeStationStatus } from '@/lib/repositories/stations';
import { findCurrentStop } from '@/lib/repositories/stopDetails';
import { cancelLineOfStation, freeLineOfDoctor } from '@/lib/repositories/doctorLeaves';
import { findTicket } from '@/lib/repositories/tickets';
import { atStation } from '@/lib/services/queue/atStation';
import { expectChange } from '@/lib/services/queue/expectChange';
import { moveLineAway } from '@/lib/services/queue/moveLine';
import { rejoinLine } from '@/lib/services/tickets/doctorGone';

/*
 * A doctor who stops calling for a while, or for today. People keep their place during a break,
 * and other free doctors may take the walk-ins.
 */

/** Stops calling for a few minutes. How many is a setting of the hospital. */
export function pauseLine(user) {
  return atStation(user, async (db, station, time) => {
    const minutes = Number((await findSettings(db)).pause_minutes);
    await goAway(db, station, { to: 'paused', until: time + minutes * MINUTE });
  });
}

/** Takes a break now. `kind` is a key of BREAKS. */
export function takeBreak(user, kind) {
  return atStation(user, async (db, station, time) => {
    await goAway(db, station, { to: 'break', until: time + BREAKS[kind].minutes * MINUTE });
  });
}

/**
 * Ends a pause or a break. A doctor who left by mistake can come back in the same way. Then
 * everyone who has not chosen another doctor or day yet is in the line again.
 */
export function comeBack(user) {
  return atStation(user, async (db, station, time) => {
    const change = { from: ['paused', 'break', 'closed'], to: 'open' };
    expectChange(await changeStationStatus(db, station.id, change));

    const choices = await findAllChoices(db);
    for (const choice of choices.filter(({ stationId }) => stationId === station.id)) {
      const ticket = await findTicket(db, choice.ticketId);
      await rejoinLine(db, { ticket, choice, ownDoctorId: station.id }, time);
    }
  });
}

/**
 * Goes home. Everyone who can see another doctor moves to one. Follow-ups, and patients who
 * come back with a report, leave the line and choose another doctor or another day.
 */
export function leaveForToday(user) {
  return atStation(user, async (db, station, time) => {
    const current = await findCurrentStop(db, station.id);
    if (current) throw new ApiError(409, 'finish_first', `Finish with ${current.code} first.`);

    const change = { from: ['open', 'paused', 'break'], to: 'closed' };
    expectChange(await changeStationStatus(db, station.id, change));
    await freeLineOfDoctor(db, station.id);
    await moveLineAway(db, station, time);
    await cancelLineOfStation(db, station.id);
  });
}

async function goAway(db, station, { to, until }) {
  expectChange(await changeStationStatus(db, station.id, { from: ['open'], to, until }));
}
