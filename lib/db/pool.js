import pg from 'pg';

// Keep a date as '2026-12-22'. The driver would turn it into a moment in the
// computer's own time zone, and that can land on the day before.
pg.types.setTypeParser(pg.types.builtins.DATE, (text) => text);

/**
 * The one set of database connections that the whole server shares.
 * It is kept on globalThis because Next.js reloads this file after every edit,
 * and each reload would otherwise open another set.
 */
export function getPool() {
  globalThis.databasePool ??= createPool();
  return globalThis.databasePool;
}

/** Closes every connection, so that a script or a test can end. */
export async function closePool() {
  await globalThis.databasePool?.end();
  globalThis.databasePool = undefined;
}

/** The address of your own database, from .env. */
export function getDatabaseUrl() {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL is missing. Copy .env.example to .env first.');
  }
  return process.env.DATABASE_URL;
}

function createPool() {
  const pool = new pg.Pool({
    connectionString: getDatabaseUrl(),
    // When every connection is busy for this long, the request fails with a message. It is long,
    // so that a rush on a slow computer still gets through.
    // Without a limit it would wait for ever, and so would everyone after it.
    connectionTimeoutMillis: 30_000,
  });
  // A connection can drop when the database restarts. Node stops the whole program for an
  // error that nobody listens to. The query that was running still fails with its own error.
  pool.on('error', (error) => console.error('A database connection was lost:', error.message));
  pool.on('connect', (connection) => connection.on('error', () => {}));
  return pool;
}
