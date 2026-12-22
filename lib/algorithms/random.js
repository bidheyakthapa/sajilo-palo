/**
 * Makes a random number source that gives the same numbers every time for the
 * same seed. This is the small, well-known generator called mulberry32.
 * @param {number} seed
 * @returns {() => number} Gives a number from 0 up to, but not including, 1
 */
export function createRandom(seed) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32;
  };
}

/**
 * @template T
 * @param {T[]} list
 * @param {() => number} random
 * @returns {T}
 */
export function pickOne(list, random) {
  return list[Math.floor(random() * list.length)];
}

/**
 * The time until the next arrival, when people come at random but at a steady rate.
 * @param {number} perHour
 * @param {() => number} random
 * @returns {number}
 */
export function drawMinutesToNextArrival(perHour, random) {
  return (-Math.log(1 - random()) * 60) / perHour;
}
