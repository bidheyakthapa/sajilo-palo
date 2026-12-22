const COLUMNS = `id, name, code, kind, ticket_fee AS "ticketFee", daily_limit AS "dailyLimit",
  slot_minutes AS "slotMinutes", closes_at AS "closesAt"`;

/** One department, or null. */
export async function findDepartment(db, id) {
  const { rows } = await db.query(`SELECT ${COLUMNS} FROM departments WHERE id = $1`, [id]);
  return rows[0] ?? null;
}

/** All departments of one kind: 'clinic', 'payment', 'lab' or 'pharmacy'. */
export async function findDepartmentsByKind(db, kind) {
  const { rows } = await db.query(
    `SELECT ${COLUMNS} FROM departments WHERE kind = $1 ORDER BY id`,
    [kind],
  );
  return rows;
}

export async function findAllDepartmentIds(db) {
  const { rows } = await db.query('SELECT id FROM departments');
  return rows.map(({ id }) => id);
}
