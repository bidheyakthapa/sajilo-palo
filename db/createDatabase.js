import pg from 'pg';

/**
 * Makes the database named in the address if it does not exist yet.
 * Its clock is set to Nepal time, so that psql shows times the way the screens do.
 */
export async function createDatabase(address) {
  const name = new URL(address).pathname.slice(1);
  if (!/^sajilo_[a-z0-9_]+$/.test(name)) {
    throw new Error(`Refused. The database name must start with sajilo_, but it is "${name}".`);
  }

  // A new database can only be made while connected to another one.
  const mainDatabase = new URL(address);
  mainDatabase.pathname = '/postgres';
  const client = new pg.Client({ connectionString: mainDatabase.href });
  await client.connect();
  try {
    const { rowCount } = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [name]);
    if (rowCount === 0) await client.query(`CREATE DATABASE ${name}`);
    await client.query(`ALTER DATABASE ${name} SET timezone TO 'Asia/Kathmandu'`);
  } finally {
    await client.end();
  }
}
