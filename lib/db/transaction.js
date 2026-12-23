import { getPool } from '@/lib/db/pool';

/**
 * Runs `work` so that all of its changes are saved together, or none are.
 * `work` receives `db`, and must send every query through it.
 */
export function withTransaction(work) {
  return runTransaction('BEGIN', work);
}

/**
 * Runs several reads that must fit together. `work` sees the whole database as it was at the
 * first read, whatever others save meanwhile. It waits for nobody, and cannot change anything.
 */
export function withSnapshot(work) {
  return runTransaction('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY', work);
}

async function runTransaction(begin, work) {
  const db = await getPool().connect();
  try {
    await db.query(begin);
    const result = await work(db);
    await db.query('COMMIT');
    return result;
  } catch (error) {
    // If the connection itself broke, the database has already undone the changes.
    await db.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    db.release();
  }
}
