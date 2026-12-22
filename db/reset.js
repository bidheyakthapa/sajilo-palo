import { closePool } from '../lib/db/pool.js';
import { withTransaction } from '../lib/db/transaction.js';
import { now } from '../lib/time/clock.js';
import { rebuildDatabase } from './build.js';

// npm run db:reset. Deletes everything and starts again with the made-up data.
await withTransaction((db) => rebuildDatabase(db, now()));
await closePool();
console.log('The database is back to the made-up data.');
