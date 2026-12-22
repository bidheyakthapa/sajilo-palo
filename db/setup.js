import { closePool, getDatabaseUrl, getPool } from '@/lib/db/pool';
import { withTransaction } from '@/lib/db/transaction';
import { now } from '@/lib/time/clock';
import { rebuildDatabase } from '@/db/build';
import { createDatabase } from '@/db/createDatabase';

// npm run db:setup. Safe to run again: it never touches a database that already has tables.
await createDatabase(getDatabaseUrl());

const { rows } = await getPool().query(`SELECT to_regclass('public.stops') IS NOT NULL AS ready`);
if (rows[0].ready) {
  console.log('The database is already set up. Use db:reset to start again.');
} else {
  await withTransaction((db) => rebuildDatabase(db, now()));
  console.log('The database is ready, with the made-up hospital in it.');
}
await closePool();
