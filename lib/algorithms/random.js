const MULTIPLIER = 48271;
const LARGEST = 2 ** 31 - 1;
const LARGEST_SEED = LARGEST - 1;

/**
 * Makes a function that gives numbers between 0 and 1, like `Math.random`.
 * The same seed always gives the same numbers, so a result can be repeated.
 * This is the Park-Miller "minimal standard" generator.
 * @param {number} seed A whole number from 1 to 2147483646. Any other would give bad numbers
 * @returns {() => number}
 */
export function createRandom(seed) {
  if (!Number.isInteger(seed) || seed < 1 || seed > LARGEST_SEED) {
    throw new RangeError(`The seed must be a whole number from 1 to ${LARGEST_SEED}.`);
  }

  let current = seed;
  return function random() {
    current = (current * MULTIPLIER) % LARGEST;
    return current / LARGEST;
  };
}
