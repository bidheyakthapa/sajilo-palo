import { keepSteady } from '../../lib/algorithms/keepSteady.js';
import { findRange, playManyTimes, roundRange } from '../../lib/algorithms/monteCarlo.js';
import { createRandom } from '../../lib/algorithms/random.js';
import { MINUTE } from '../../lib/algorithms/rules.js';
import { HOUR } from './hospital.js';
import { makeDay } from './makeDay.js';
import { makeSeed } from './makeSeed.js';
import { ourMethod } from './methods.js';
import { playDay } from './playDay.js';
import { describeDepartment, makePastFacts } from './whatWeKnow.js';

const FIRST_LOOK_AT = 9.5 * HOUR;
const LAST_LOOK_AT = 13.5 * HOUR;
const LOOKS = 30;

/** The two ways to show a range: always the newest, or our rule. */
const ways = {
  newest: (shown, fresh) => fresh,
  steady: keepSteady,
};

/**
 * Watches the phones for half an hour of each made-up day, once a minute. Counts how often a
 * range changes, how often it goes back to one it had before, and how often it is right.
 * @param {object} dayType
 * @param {number} days
 * @param {number} seed
 * @returns {Record<string, { looks: number, changes: number, jumpsBack: number, right: number }>}
 */
export function checkSteady(dayType, days, seed) {
  const totals = {};
  for (const way of Object.keys(ways)) {
    totals[way] = { looks: 0, changes: 0, jumpsBack: 0, right: 0 };
  }
  for (let number = 0; number < days; number += 1) {
    for (const { way, stop, callsBefore, ranges } of watchOneDay(dayType, seed, number)) {
      const realStart = stop.calls[callsBefore] + stop.visit.walkingMinutes * MINUTE;
      addPhone(totals[way], ranges, realStart);
    }
  }
  return totals;
}

function watchOneDay(dayType, seed, dayNumber) {
  const random = createRandom(makeSeed(seed, dayType.name, dayNumber, 'watch'));
  const past = makePastFacts(dayType, makeSeed(seed, dayType.name, dayNumber, 'past'));
  const firstLook = FIRST_LOOK_AT + random() * (LAST_LOOK_AT - FIRST_LOOK_AT);
  const phones = new Map();

  const look = (hospital) => {
    const times = playManyTimes(describeDepartment(hospital), past, hospital.now, random);
    for (const { stop } of hospital.stations.flatMap(({ waiting }) => waiting)) {
      const fresh = roundRange(findRange(times.get(stop.id)), times.get(stop.id));
      for (const way of Object.keys(ways)) {
        // Someone who missed a call waits for a new one, so that is a new phone here.
        const key = `${way} ${stop.id} ${stop.calls.length}`;
        const phone = phones.get(key) ?? { way, stop, callsBefore: stop.calls.length, ranges: [] };
        phone.ranges.push(ways[way](phone.ranges.at(-1), fresh, times.get(stop.id)));
        phones.set(key, phone);
      }
    }
  };
  const visitors = Array.from({ length: LOOKS }, (_, minute) => ({
    time: firstLook + minute * MINUTE,
    look,
  }));
  playDay(makeDay(dayType, seed, dayNumber), ourMethod, visitors);
  return [...phones.values()];
}

function addPhone(total, ranges, realStart) {
  const seen = new Set();
  let before = null;
  for (const { from, to } of ranges) {
    const range = `${from} ${to}`;
    total.looks += 1;
    if (realStart >= from && realStart <= to) total.right += 1;
    if (before !== null && range !== before) {
      total.changes += 1;
      if (seen.has(range)) total.jumpsBack += 1;
    }
    seen.add(range);
    before = range;
  }
}
