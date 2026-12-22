/*
 * The lists that a doctor taps from.
 */

/** Every test, and how many days it usually takes. 0 means the same day. */
export async function findTests(db) {
  const { rows } = await db.query(
    'SELECT id, name, usual_days AS "usualDays" FROM tests ORDER BY id',
  );
  return rows;
}

export async function findMedicines(db) {
  const { rows } = await db.query('SELECT id, name FROM medicines ORDER BY id');
  return rows;
}
