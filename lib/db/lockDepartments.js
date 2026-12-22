/**
 * Makes everyone else who wants to change these departments' lines wait until
 * this transaction ends. Call it first, before reading any line.
 * Always locking the lower id first means two actions can never wait for each other.
 */
export async function lockDepartments(db, departmentIds) {
  await db.query('SELECT id FROM departments WHERE id = ANY($1) ORDER BY id FOR UPDATE', [
    departmentIds,
  ]);
}
