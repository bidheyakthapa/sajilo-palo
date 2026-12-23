import { keepSteady } from './keepSteady.js';
import { addMinutesLeft } from './minutesLeft.js';
import { playDepartment } from './playDepartment.js';
import {
  MINUTE,
  ROUND_TO_MINUTES,
  SHARE_BEFORE_RANGE,
  SHARE_BEFORE_RANGE_ENDS,
  TIMES_TO_PLAY,
} from './rules.js';
import { chooseVisitRatios } from './visitRatios.js';

/**
 * Monte Carlo: plays the rest of the day many times, and gives each waiting
 * patient the range that holds the middle 80% of their start times.
 * @param {import('./types.js').Department} department
 * @param {import('./types.js').PastFacts} past
 * @param {number} now
 * @param {() => number} random `Math.random`, or a source with a seed in tests
 * @param {Map<number, { from: number, to: number }>} [shownRanges] What the patients see now,
 *   by stop id
 * @returns {{ id: number, from: number, to: number }[]} Leaves out anyone nobody can call,
 *   such as a follow-up whose doctor has gone home
 */
export function estimateStartTimes(department, past, now, random, shownRanges = new Map()) {
  const startTimes = playManyTimes(department, past, now, random);
  return [...startTimes].map(([id, times]) => {
    const range = roundRange(findRange(times), times);
    return { id, ...keepSteady(shownRanges.get(id), range, times) };
  });
}

/**
 * Every start time each waiting patient had, one per play.
 * @param {import('./types.js').Department} department
 * @param {import('./types.js').PastFacts} past
 * @param {number} now
 * @param {() => number} random
 * @returns {Map<number, number[]>} By stop id
 */
export function playManyTimes(department, past, now, random) {
  refuseEmptyFacts(past);
  const pastWithRatios = { ...past, visitRatios: chooseVisitRatios(past.visitRatios) };
  const departmentNow = addMinutesLeft(department, pastWithRatios, now);
  const startTimes = new Map();

  for (let play = 0; play < TIMES_TO_PLAY; play += 1) {
    for (const [id, startsAt] of playDepartment(departmentNow, pastWithRatios, now, random)) {
      if (!startTimes.has(id)) startTimes.set(id, []);
      startTimes.get(id).push(startsAt);
    }
  }
  return startTimes;
}

// Picking from an empty list would give no time at all, and the person would be
// left out of the day without anyone noticing.
function refuseEmptyFacts(past) {
  for (const name of ['paymentMinutes', 'labMinutes', 'walkingMinutes', 'minutesAfterAppointment']) {
    if (past[name].length === 0) {
      throw new RangeError(`The past facts need at least one value in ${name}.`);
    }
  }
}

/**
 * The middle 80% of the times: 1 in 10 is earlier, and 1 in 10 is later.
 * @param {number[]} times
 * @returns {{ from: number, to: number }}
 */
export function findRange(times) {
  const sorted = [...times].sort((a, b) => a - b);
  return {
    from: sorted[Math.ceil(sorted.length * SHARE_BEFORE_RANGE) - 1],
    to: sorted[Math.ceil(sorted.length * SHARE_BEFORE_RANGE_ENDS) - 1],
  };
}

/**
 * Rounds a range to marks of 5 minutes. Rounding can cut off a big part of a
 * short range, so it is made wider again until it holds 80% of the plays.
 * @param {{ from: number, to: number }} range
 * @param {number[]} times The start times the range was made from
 * @returns {{ from: number, to: number }}
 */
export function roundRange(range, times) {
  const step = ROUND_TO_MINUTES * MINUTE;
  const mostOutside = times.length * (SHARE_BEFORE_RANGE + 1 - SHARE_BEFORE_RANGE_ENDS);
  let from = roundTime(range.from, step);
  let to = roundTime(range.to, step);

  while (true) {
    const tooEarly = times.filter((time) => time < from).length;
    const tooLate = times.filter((time) => time > to).length;
    if (tooEarly + tooLate <= mostOutside) return { from, to };
    if (tooEarly > tooLate) from -= step;
    else to += step;
  }
}

// 5-minute marks fall at the same moments in Nepal, which is 5 h 45 min ahead of UTC.
function roundTime(time, step) {
  return Math.round(time / step) * step;
}
