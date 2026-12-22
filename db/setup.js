import { closePool, getDatabaseUrl } from '@/lib/db/pool';
import { withTransaction } from '@/lib/db/transaction';
import { now } from '@/lib/time/clock';
import { buildIfEmpty } from '@/db/build';
import { createDatabase } from '@/db/createDatabase';

// npm run db:setup. Safe to run again: it never changes a database that has tables in it.
await createDatabase(getDatabaseUrl());
const wasBuilt = await withTransaction((db) => buildIfEmpty(db, now()));
await closePool();

console.log(
  wasBuilt
    ? 'The database is ready, with the made-up hospital in it.'
    : 'This database already has tables in it, so nothing was changed. Use db:reset to start again.',
);
