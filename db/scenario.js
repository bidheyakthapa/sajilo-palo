import { closePool, getDatabaseUrl } from '@/lib/db/pool';
import { withTransaction } from '@/lib/db/transaction';
import { now } from '@/lib/time/clock';
import { rebuildWithScenario } from '@/db/build';
import { createDatabase } from '@/db/createDatabase';
import { SCENARIOS } from '@/db/scenarios/index';

// npm run db:scenario busy-day. Resets the database, then fills the lines.
const name = process.argv[2];
if (!Object.hasOwn(SCENARIOS, name ?? '')) {
  console.error(`Choose a scenario: ${Object.keys(SCENARIOS).join(', ')}`);
  process.exit(1);
}

await createDatabase(getDatabaseUrl());
await withTransaction((db) => rebuildWithScenario(db, now(), name));
await closePool();
console.log(`The database is ready with the scenario "${name}".`);
