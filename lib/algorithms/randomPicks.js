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
