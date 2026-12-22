import { closePool, getPool } from '../lib/db/pool.js';
import { withTransaction } from '../lib/db/transaction.js';
import { now } from '../lib/time/clock.js';
import { rebuildDatabase } from './build.js';
import { createDatabase } from './createDatabase.js';

// npm run db:setup. Safe to run again: it never touches a database that already has tables.
getPool(); // stops early with a clear message when DATABASE_URL is missing
await createDatabase(process.env.DATABASE_URL);

const { rows } = await getPool().query(`SELECT to_regclass('public.stops') IS NOT NULL AS ready`);
if (rows[0].ready) {
  console.log('The database is already set up. Use db:reset to start again.');
} else {
  await withTransaction((db) => rebuildDatabase(db, now()));
  console.log('The database is ready, with the made-up hospital in it.');
}
await closePool();
