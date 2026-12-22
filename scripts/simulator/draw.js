/** A random number around 0, usually between -1 and 1. This is the Box-Muller method. */
function drawNormal(random) {
  return Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
}

/**
 * A random length that is never below 0. Most are a little short and a few are
 * very long, like real visits. This is a lognormal distribution.
 * @param {{ average: number, spread: number }} shape A spread of 0.45 means about 45% of the average
 * @param {() => number} random
 * @returns {number}
 */
export function drawLength({ average, spread }, random) {
  const variance = Math.log(1 + spread ** 2);
  return average * Math.exp(Math.sqrt(variance) * drawNormal(random) - variance / 2);
}

/**
 * @param {{ average: number, deviation: number }} shape
 * @param {() => number} random
 * @returns {number} Can be below 0
 */
export function drawAround({ average, deviation }, random) {
  return average + deviation * drawNormal(random);
}
