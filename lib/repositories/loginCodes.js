/** Saves a new code. It replaces the old one for this phone and starts the tries again. */
export async function saveLoginCode(db, { phone, code, expiresAt }) {
  await db.query(
    `INSERT INTO login_codes (phone, code, expires_at) VALUES ($1, $2, $3)
     ON CONFLICT (phone) DO UPDATE
       SET code = excluded.code, expires_at = excluded.expires_at, tries = 0`,
    [phone, code, expiresAt],
  );
}

/** The code for a phone, or null. Another try for this phone waits until this one is counted. */
export async function lockLoginCode(db, phone) {
  const { rows } = await db.query(
    `SELECT code, expires_at AS "expiresAt", tries FROM login_codes
     WHERE phone = $1 FOR UPDATE`,
    [phone],
  );
  return rows[0] ?? null;
}

export async function countWrongCode(db, phone) {
  await db.query('UPDATE login_codes SET tries = tries + 1 WHERE phone = $1', [phone]);
}

export async function deleteLoginCode(db, phone) {
  await db.query('DELETE FROM login_codes WHERE phone = $1', [phone]);
}
