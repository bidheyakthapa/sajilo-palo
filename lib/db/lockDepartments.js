/**
 * Makes everyone else who wants to change these departments' lines wait until
 * this transaction ends. Call it first, before reading any line.
 * Always locking the lower id first means two actions can never wait for each other.
 * NO KEY lets others still save rows that point to a department, which a plain
 * FOR UPDATE would hold up until both sides wait for each other.
 */
export async function lockDepartments(db, departmentIds) {
  const ids = [...new Set(departmentIds)];
  const { rowCount } = await db.query(
    'SELECT id FROM departments WHERE id = ANY($1) ORDER BY id FOR NO KEY UPDATE',
    [ids],
  );
  if (ids.length === 0 || rowCount !== ids.length) {
    throw new Error(`Cannot lock these departments: ${ids.join(', ') || 'none given'}`);
  }
}
