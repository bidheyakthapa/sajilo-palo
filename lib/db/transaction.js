import { getPool } from '@/lib/db/pool';

/**
 * Runs `work` so that all of its changes are saved together, or none are.
 * `work` receives `db`, and must send every query through it.
 */
export async function withTransaction(work) {
  const db = await getPool().connect();
  try {
    await db.query('BEGIN');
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
