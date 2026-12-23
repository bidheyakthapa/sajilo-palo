/** All settings as one object, such as { head_start_minutes: '20' }. The values are text. */
export async function findSettings(db) {
  const { rows } = await db.query('SELECT key, value FROM settings');
  return Object.fromEntries(rows.map(({ key, value }) => [key, value]));
}

/** The last day the morning clean-up ran, such as '2026-12-22'. */
export async function findLastOpenedOn(db) {
  const { rows } = await db.query(`SELECT value FROM settings WHERE key = 'last_opened_on'`);
  return rows[0].value;
}

/**
 * Writes down that the hospital is open today. Returns false if another request already did.
 * That other request holds the row until its clean-up is saved, so this one waits for it.
 */
export async function saveOpenedOn(db, today) {
  const { rowCount } = await db.query(
    `UPDATE settings SET value = $1 WHERE key = 'last_opened_on' AND value <> $1`,
    [today],
  );
  return rowCount === 1;
}

export async function saveSetting(db, key, value) {
  await db.query('UPDATE settings SET value = $2 WHERE key = $1', [key, String(value)]);
}
