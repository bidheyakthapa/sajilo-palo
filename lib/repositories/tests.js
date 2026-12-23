/** Every lab test with the days it usually takes. 0 means the same day. */
export async function findTestDays(db) {
  const { rows } = await db.query(
    'SELECT id, name, usual_days AS "usualDays" FROM tests ORDER BY id',
  );
  return rows;
}

/** Returns false if there is no such test. */
export async function saveTestDays(db, { id, usualDays }) {
  const { rowCount } = await db.query('UPDATE tests SET usual_days = $2 WHERE id = $1', [
    id,
    usualDays,
  ]);
  return rowCount === 1;
}
