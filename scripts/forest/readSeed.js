import { createRandom } from '../../lib/algorithms/random.js';

/** Reads the seed typed after `npm run forest --`. Stops with a plain message if it is not allowed. */
export function readSeed(text = '1') {
  const seed = Number(text);
  try {
    createRandom(seed);
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
  return seed;
}
