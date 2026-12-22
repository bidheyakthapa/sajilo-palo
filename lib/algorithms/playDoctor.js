import { hasStarted, isWorking } from './leastWork.js';
import { pickOne } from './randomPicks.js';
import { MINUTE } from './rules.js';

/**
 * A station while a day is being played. It is also a normal Station, so the
 * real rules can use it.
 * @typedef {import('./types.js').Station & { freeAt: number, breaksTaken: number }} PlayedDoctor
 */

/**
 * Copies a station, and guesses when the doctor will be free to call someone.
 * @param {import('./types.js').Station} station With `minutesLeft` added to the current patient
 * @param {import('./types.js').PastFacts} past
 * @param {number} now
 * @param {() => number} random
 * @returns {PlayedDoctor}
 */
export function prepareDoctor(station, past, now, random) {
  return {
    ...station,
    waiting: [...station.waiting],
    breaks: joinBreaks(station, now),
    breaksTaken: 0,
    freeAt: isWorking(station) ? drawFreeTime(station, past, now, random) : Infinity,
  };
}

function drawFreeTime(station, past, now, random) {
  const { currentPatient } = station;
  if (currentPatient === null) return hasStarted(station, now) ? now : station.startsAt;

  // Someone who has been called still has to walk to the room.
  const walkingMinutes = currentPatient.startedAt === null ? pickOne(past.walkingMinutes, random) : 0;
  return now + (walkingMinutes + pickOne(currentPatient.minutesLeft, random)) * MINUTE;
}

// A break that has begun keeps its end time. Breaks that overlap become one.
function joinBreaks({ breaks, currentPatient }, now) {
  const joined = [];
  for (const { startsAt, endsAt } of [...breaks].sort((a, b) => a.startsAt - b.startsAt)) {
    const last = joined.at(-1);
    if (last !== undefined && startsAt <= last.endsAt) {
      last.endsAt = Math.max(last.endsAt, endsAt);
    } else {
      joined.push({ startsAt, endsAt });
    }
  }
  if (currentPatient !== null) return joined;
  return joined
    .filter(({ endsAt }) => endsAt > now)
    .map(({ startsAt, endsAt }) => ({ startsAt: Math.max(startsAt, now), endsAt }));
}

/**
 * Says whether the doctor can call someone. A break that is due begins first,
 * and lasts its full length even when a long visit made it start late.
 * @param {PlayedDoctor} doctor
 * @param {number} time
 * @returns {boolean}
 */
export function isFree(doctor, time) {
  while (doctor.breaksTaken < doctor.breaks.length) {
    const { startsAt, endsAt } = doctor.breaks[doctor.breaksTaken];
    const beginsAt = Math.max(startsAt, doctor.freeAt);
    if (beginsAt > time) break;

    doctor.freeAt = beginsAt + endsAt - startsAt;
    doctor.breaks[doctor.breaksTaken] = { startsAt: beginsAt, endsAt: doctor.freeAt };
    doctor.breaksTaken += 1;
  }
  return doctor.freeAt <= time;
}
