import { parseArgs } from 'node:util';
import { parts } from './simulator/parts.js';

/**
 * Plays thousands of made-up days with the real queue rules, and prints the
 * tables for the report. The same options always print the same numbers.
 *
 *   npm run simulate
 *   npm run simulate -- --days 10000
 *   npm run simulate -- --part range
 */
const { values } = parseArgs({
  options: {
    days: { type: 'string', default: '2000' },
    seed: { type: 'string', default: '1' },
    part: { type: 'string' },
  },
});

const days = Number(values.days);
const seed = Number(values.seed);
const names = values.part ? [values.part] : Object.keys(parts);

if (!Number.isInteger(days) || days < 100) fail('--days must be a whole number, 100 or more.');
if (!Number.isInteger(seed) || seed < 1) fail('--seed must be a whole number, 1 or more.');
if (!names.every((name) => name in parts)) {
  fail(`--part must be one of: ${Object.keys(parts).join(', ')}.`);
}

console.log(`All patients are made up. ${days} days, seed ${seed}. Waits are in minutes.`);
for (const name of names) parts[name](days, seed);

function fail(message) {
  console.error(message);
  process.exit(1);
}
