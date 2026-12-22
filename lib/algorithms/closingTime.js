import { chooseStation } from './leastWork.js';

/**
 * Says whether a department should stop taking walk-ins, because no doctor
 * could finish one more visit before their day ends.
 * @param {import('./types.js').Station[]} stations All stations of one department
 * @param {number} visitMinutes How long a new visit should take
 * @param {number} now
 * @returns {boolean}
 */
export function shouldStopWalkIns(stations, visitMinutes, now) {
  const walkIn = { sortTime: now, dueAt: null, predictedMinutes: visitMinutes };
  return chooseStation(walkIn, stations, now) === null;
}
