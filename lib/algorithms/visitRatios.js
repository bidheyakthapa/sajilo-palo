import { FEWEST_RATIOS_TO_USE } from './rules.js';

// Average 1 and a spread of about 45%, with a few visits that take twice as long.
const MADE_UP_RATIOS = [
  0.38, 0.49, 0.56, 0.62, 0.67, 0.71, 0.76, 0.8, 0.84, 0.88,
  0.93, 0.98, 1.03, 1.08, 1.14, 1.22, 1.31, 1.43, 1.63, 2.54,
];

/**
 * How far real visits were from their predicted length. Uses made-up numbers
 * until there are enough past visits.
 * @param {number[]} pastRatios Real minutes divided by predicted minutes
 * @returns {number[]}
 */
export function chooseVisitRatios(pastRatios) {
  return pastRatios.length < FEWEST_RATIOS_TO_USE ? MADE_UP_RATIOS : pastRatios;
}
