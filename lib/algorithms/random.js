const MULTIPLIER = 48271;
const LARGEST = 2 ** 31 - 1;

/**
 * Makes a function that gives numbers between 0 and 1, like `Math.random`.
 * The same seed always gives the same numbers, so a result can be repeated.
 * This is the Park-Miller "minimal standard" generator.
 * @param {number} seed A whole number, 1 or more
 * @returns {() => number}
 */
export function createRandom(seed) {
  let current = seed;
  return function random() {
    current = (current * MULTIPLIER) % LARGEST;
    return current / LARGEST;
  };
}
