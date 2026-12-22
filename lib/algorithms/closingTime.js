import { chooseStation, minutesUntilTurn } from './leastWork.js';
import { MINUTE } from './rules.js';

/**
 * Says whether a department should stop taking walk-ins, because one who
 * joined now would not be finished before closing time.
 * @param {import('./types.js').Station[]} stations All stations of one department
 * @param {number} visitMinutes How long a new visit should take
 * @param {number} now
 * @param {number} closesAt
 * @returns {boolean}
 */
export function shouldStopWalkIns(stations, visitMinutes, now, closesAt) {
  const walkIn = { sortTime: now, dueAt: null, predictedMinutes: visitMinutes };
  const station = chooseStation(walkIn, stations, now);
  if (station === null) return true;

  const minutesNeeded = minutesUntilTurn(walkIn, station, now) + visitMinutes;
  return now + minutesNeeded * MINUTE > closesAt;
}
