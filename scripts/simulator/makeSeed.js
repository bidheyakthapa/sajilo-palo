import { createHash } from 'node:crypto';

const LARGEST_SEED = 2 ** 31 - 2;

/**
 * Turns a name, such as seed 1, "Busy" and day 7, into a seed for `createRandom`.
 *
 * The hash mixes the name well, so days 7 and 8 have nothing in common. Seeds 7
 * and 8 would start almost the same. A seed drawn from `createRandom` would be
 * worse: each day would repeat the day before it, one number later.
 * @param {...(string|number)} name
 * @returns {number}
 */
export function makeSeed(...name) {
  const hash = createHash('sha256').update(name.join(' ')).digest();
  return 1 + (hash.readUInt32BE() % LARGEST_SEED);
}
