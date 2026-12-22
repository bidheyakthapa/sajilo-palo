import {
  FEWEST_VISITS_TO_AVERAGE,
  LONGEST_REAL_VISIT,
  RECENT_VISITS_TO_USE,
  SHORTEST_REAL_VISIT,
} from './rules.js';

/**
 * Predicts how long a visit will take, from the average of recent visits.
 * @param {number[]} pastMinutes Lengths of finished visits of the same type, newest first
 * @param {number} defaultMinutes The answer when there are too few visits to average
 * @returns {number}
 */
export function predictVisitMinutes(pastMinutes, defaultMinutes) {
  const recent = pastMinutes.filter(isRealVisit).slice(0, RECENT_VISITS_TO_USE);
  if (recent.length < FEWEST_VISITS_TO_AVERAGE) return defaultMinutes;

  const total = recent.reduce((sum, minutes) => sum + minutes, 0);
  return total / recent.length;
}

/** Very short or very long times usually mean someone forgot to press a button. */
export function isRealVisit(minutes) {
  return minutes >= SHORTEST_REAL_VISIT && minutes <= LONGEST_REAL_VISIT;
}
