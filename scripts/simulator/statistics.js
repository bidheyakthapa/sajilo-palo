/** @param {number[]} numbers */
export function average(numbers) {
  return numbers.reduce((sum, number) => sum + number, 0) / numbers.length;
}

/**
 * How far the average may be from the true one. Running again with other
 * made-up days gives an answer within this distance about 95% of the time.
 * @param {number[]} numbers One per day, so that each one is independent
 * @returns {number}
 */
export function marginOfError(numbers) {
  const middle = average(numbers);
  const variance = average(numbers.map((number) => (number - middle) ** 2));
  return 1.96 * Math.sqrt(variance / numbers.length);
}

/**
 * The value that this share of the numbers is below.
 * @param {number[]} numbers
 * @param {number} share Between 0 and 1
 * @returns {number}
 */
export function valueAt(numbers, share) {
  const sorted = [...numbers].sort((a, b) => a - b);
  return sorted[Math.floor(share * (sorted.length - 1))];
}
