/**
 * Adds one row and returns it with its new id.
 * Table and column names come only from our own files, never from a person.
 */
export async function insertRow(db, table, row) {
  const columns = Object.keys(row);
  const places = columns.map((_, index) => `$${index + 1}`);
  const { rows } = await db.query(
    `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${places.join(', ')}) RETURNING *`,
    Object.values(row),
  );
  return rows[0];
}

/** Finds a row by its name, so the made-up data can say 'Dr. Sharma' instead of an id. */
export async function findByName(db, table, name) {
  const { rows } = await db.query(`SELECT * FROM ${table} WHERE name = $1`, [name]);
  if (rows.length === 0) throw new Error(`There is no "${name}" in ${table}`);
  return rows[0];
}
