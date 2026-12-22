import { closePool } from '../lib/db/pool.js';
import { withTransaction } from '../lib/db/transaction.js';
import { now } from '../lib/time/clock.js';
import { rebuildWithScenario } from './build.js';
import { SCENARIOS } from './scenarios/index.js';

// npm run db:scenario busy-day. Resets the database, then fills the lines.
const name = process.argv[2];
if (!Object.hasOwn(SCENARIOS, name ?? '')) {
  console.error(`Choose a scenario: ${Object.keys(SCENARIOS).join(', ')}`);
  process.exit(1);
}

await withTransaction((db) => rebuildWithScenario(db, now(), name));
await closePool();
console.log(`The database is ready with the scenario "${name}".`);
