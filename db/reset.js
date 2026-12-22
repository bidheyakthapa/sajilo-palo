import { closePool, getDatabaseUrl } from '@/lib/db/pool';
import { withTransaction } from '@/lib/db/transaction';
import { now } from '@/lib/time/clock';
import { rebuildDatabase } from '@/db/build';
import { createDatabase } from '@/db/createDatabase';

// npm run db:reset. Deletes everything and starts again with the made-up data.
await createDatabase(getDatabaseUrl());
await withTransaction((db) => rebuildDatabase(db, now()));
await closePool();
console.log('The database is back to the made-up data.');
