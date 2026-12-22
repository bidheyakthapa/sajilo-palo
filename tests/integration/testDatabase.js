import { after, before } from 'node:test';
import pg from 'pg';
import { rebuildWithScenario } from '@/db/build';
import { createDatabase } from '@/db/createDatabase';
import { closePool } from '@/lib/db/pool';
import { withTransaction } from '@/lib/db/transaction';

/** A Tuesday morning when all three Medicine doctors are at work. */
export const NOW = new Date('2026-12-22T10:41:00+05:45');

/**
 * Gives a test file its own database, so files can run at the same time and
 * your own data is never touched. The database is removed at the end.
 */
export function setUpTestDatabase(suffix, scenario = 'empty-day') {
  const ownDatabase = process.env.DATABASE_URL;
  const address = new URL(ownDatabase);
  address.pathname += `_${suffix}`;

  before(async () => {
    process.env.DATABASE_URL = address.href;
    process.env.CHECK_IN_SECRET = 'only for tests';
    process.env.APP_URL = 'http://test';
    await createDatabase(address.href);
    await withTransaction((db) => rebuildWithScenario(db, NOW, scenario));
  });

  after(async () => {
    await closePool();
    const client = new pg.Client({ connectionString: ownDatabase });
    await client.connect();
    await client.query(`DROP DATABASE ${address.pathname.slice(1)}`);
    await client.end();
  });
}

/** Runs a test and then takes back everything it changed. */
export async function withRollback(work) {
  const undo = new Error('undo');
  await withTransaction(async (db) => {
    await work(db);
    throw undo;
  }).catch((error) => {
    if (error !== undo) throw error;
  });
}
