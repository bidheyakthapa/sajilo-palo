/** Adds the person who owns the account. Their relation is 'self'. */
export async function insertAccountHolder(db, { accountId, name, birthYear, sex }) {
  await db.query(
    `INSERT INTO patients (account_id, name, birth_year, sex, relation)
     VALUES ($1, $2, $3, $4, 'self')`,
    [accountId, name, birthYear, sex],
  );
}
