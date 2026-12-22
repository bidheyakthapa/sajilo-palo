/** The id of the account with this phone number, or null. */
export async function findAccountId(db, phone) {
  const { rows } = await db.query('SELECT id FROM accounts WHERE phone = $1', [phone]);
  return rows[0]?.id ?? null;
}

/** Adds a phone number and returns the id of its account. */
export async function insertAccount(db, phone) {
  const { rows } = await db.query('INSERT INTO accounts (phone) VALUES ($1) RETURNING id', [phone]);
  return rows[0].id;
}
