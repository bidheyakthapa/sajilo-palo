import { findRange, playManyTimes, roundRange } from '../../lib/algorithms/monteCarlo.js';
import { pickNextPatient } from '../../lib/algorithms/pickNext.js';
import { createRandom } from '../../lib/algorithms/random.js';
import { MINUTE } from '../../lib/algorithms/rules.js';
import { HOUR } from './hospital.js';
import { makeDay } from './makeDay.js';
import { makeSeed } from './makeSeed.js';
import { ourMethod } from './methods.js';
import { playDay } from './playDay.js';
import { describeDepartment, makePastFacts } from './whatWeKnow.js';

const FIRST_LOOK_AT = 9.5 * HOUR;
const LAST_LOOK_AT = 14.5 * HOUR;

/**
 * One guess and what really happened.
 * @typedef {object} Guess
 * @property {number} dayNumber
 * @property {number} peopleAhead In the same line, when we looked
 * @property {boolean} isInside The real start was inside the range before rounding
 * @property {boolean} isInsideShown The same for the rounded range that the patient sees
 * @property {boolean} isBeforeShown Called earlier than the patient was told
 * @property {number} shownMinutes How wide the shown range is
 */

/**
 * Looks at each made-up day once, at a random moment. Estimates the start of
 * everyone who is waiting, then lets the day go on and compares.
 * @param {object} dayType
 * @param {number} days
 * @param {number} seed
 * @param {{ today?: object, usualDayType?: object, forget?: Function }} [options]
 *   `today` is how the day differs from what the hospital knows, as in makeDay.
 *   `usualDayType` is what the hospital expects, when it is wrong about today.
 *   `forget` changes what the estimate is told
 * @returns {Guess[]}
 */
export function checkPromise(dayType, days, seed, options = {}) {
  const guesses = [];
  for (let number = 0; number < days; number += 1) {
    guesses.push(...checkOneDay(dayType, seed, number, options));
  }
  return guesses;
}

function checkOneDay(dayType, seed, dayNumber, { today, usualDayType = dayType, forget }) {
  // The estimate gets its own random numbers, so it cannot know what the day will bring.
  const random = createRandom(makeSeed(seed, dayType.name, dayNumber, 'estimate'));
  const past = makePastFacts(usualDayType, makeSeed(seed, dayType.name, dayNumber, 'past'));
  const time = FIRST_LOOK_AT + random() * (LAST_LOOK_AT - FIRST_LOOK_AT);
  let guesses = [];

  const look = (hospital) => {
    const seen = { department: describeDepartment(hospital), past };
    const { department, past: facts } = forget ? forget(seen) : seen;
    const startTimes = playManyTimes(department, facts, time, random);
    guesses = hospital.stations.flatMap((station) =>
      listInCallingOrder(station.waiting, time).map(({ stop }, peopleAhead) => ({
        stop, peopleAhead, callsBefore: stop.calls.length, times: startTimes.get(stop.id),
      })),
    );
  };
  playDay(makeDay(dayType, seed, dayNumber, today), ourMethod, [{ time, look }]);
  return guesses.map((guess) => ({ dayNumber, ...compareWithReality(guess) }));
}

function listInCallingOrder(waiting, now) {
  let line = waiting;
  const order = [];
  while (line.length > 0) {
    const next = pickNextPatient(line, now);
    order.push(next);
    line = line.filter((person) => person !== next);
  }
  return order;
}

function compareWithReality({ stop, peopleAhead, callsBefore, times }) {
  const realStart = stop.calls[callsBefore] + stop.visit.walkingMinutes * MINUTE;
  const range = findRange(times);
  const shown = roundRange(range, times);
  return {
    peopleAhead,
    isInside: realStart >= range.from && realStart <= range.to,
    isInsideShown: realStart >= shown.from && realStart <= shown.to,
    isBeforeShown: realStart < shown.from,
    shownMinutes: (shown.to - shown.from) / MINUTE,
  };
}
