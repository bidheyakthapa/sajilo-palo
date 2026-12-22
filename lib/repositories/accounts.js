/** The id of the account with this phone number, or null. */
export async function findAccountId(db, phone) {
  const { rows } = await db.query('SELECT id FROM accounts WHERE phone = $1', [phone]);
  return rows[0]?.id ?? null;
}

/**
 * Adds a phone number and returns the id of its account, or null if the phone has one already.
 * If someone else is adding the same phone right now, this waits to see whether they succeed.
 */
export async function insertAccount(db, phone) {
  const { rows } = await db.query(
    'INSERT INTO accounts (phone) VALUES ($1) ON CONFLICT (phone) DO NOTHING RETURNING id',
    [phone],
  );
  return rows[0]?.id ?? null;
}

/** Another action that adds someone to this account waits until this one is saved. */
export async function lockAccount(db, id) {
  await db.query('SELECT id FROM accounts WHERE id = $1 FOR NO KEY UPDATE', [id]);
}
