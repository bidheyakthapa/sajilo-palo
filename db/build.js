import { readdir, readFile } from 'node:fs/promises';
import { openHospitalNow } from '@/db/scenarios/openNow';
import { SCENARIOS } from '@/db/scenarios/index';
import { seedDatabase } from '@/db/seed/index';

const SCHEMA_FOLDER = new URL('./schema/', import.meta.url);

/** Removes everything, then makes the tables again and fills them with made-up data. */
export async function rebuildDatabase(db, now) {
  await refuseOtherDatabases(db);
  await db.query('DROP SCHEMA public CASCADE');
  await db.query('CREATE SCHEMA public');
  await showNepalTime(db);
  await createTables(db);
  await seedDatabase(db, now);
}

/** Builds the database only if it has no tables or views. Returns whether it did. */
export async function buildIfEmpty(db, now) {
  const { rowCount } = await db.query(
    `SELECT 1 FROM pg_class JOIN pg_namespace ON pg_namespace.oid = pg_class.relnamespace
     WHERE nspname = 'public' LIMIT 1`,
  );
  if (rowCount > 0) return false;
  await rebuildDatabase(db, now);
  return true;
}

/** Rebuilds the database, then adds the people in one scenario. */
export async function rebuildWithScenario(db, now, name) {
  await rebuildDatabase(db, now);
  await openHospitalNow(db, now);
  await SCENARIOS[name](db, now);
}

/** Makes psql show times the way the screens do. */
async function showNepalTime(db) {
  const { rows } = await db.query('SELECT current_database() AS name');
  const name = db.escapeIdentifier(rows[0].name);
  await db.query(`ALTER DATABASE ${name} SET timezone TO 'Asia/Kathmandu'`);
}

/** The files are numbered because later tables point to earlier ones. */
async function createTables(db) {
  const files = (await readdir(SCHEMA_FOLDER)).sort();
  for (const file of files) {
    await db.query(await readFile(new URL(file, SCHEMA_FOLDER), 'utf8'));
  }
}

/** Other projects run on this computer. A wrong DATABASE_URL must never empty one of them. */
async function refuseOtherDatabases(db) {
  const { rows } = await db.query('SELECT current_database() AS name');
  const { name } = rows[0];
  if (!name.startsWith('sajilo_')) {
    throw new Error(`Refused. "${name}" does not start with sajilo_, so it may not be ours.`);
  }
}
