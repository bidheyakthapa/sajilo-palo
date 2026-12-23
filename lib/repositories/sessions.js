export async function insertSession(db, { tokenHash, accountId, staffId, expiresAt }) {
  await db.query(
    `INSERT INTO sessions (token_hash, account_id, staff_id, expires_at)
     VALUES ($1, $2, $3, $4)`,
    [tokenHash, accountId, staffId, expiresAt],
  );
}

export async function deleteSession(db, tokenHash) {
  await db.query('DELETE FROM sessions WHERE token_hash = $1', [tokenHash]);
}

/** Signs a staff member out on every device. */
export async function deleteSessionsOfStaff(db, staffId) {
  await db.query('DELETE FROM sessions WHERE staff_id = $1', [staffId]);
}

/** The person behind a session that has not ended, or null. A patient's staff columns are null. */
export async function findSessionUser(db, tokenHash, now) {
  const { rows } = await db.query(
    `SELECT
       coalesce(staff.role, 'patient') AS role,
       coalesce(staff.name, patients.name) AS name,
       sessions.account_id AS "accountId",
       sessions.staff_id AS "staffId",
       staff.department_id AS "departmentId",
       stations.id AS "stationId",
       stations.name AS "stationName"
     FROM sessions
     LEFT JOIN patients
       ON patients.account_id = sessions.account_id AND patients.relation = 'self'
     LEFT JOIN staff ON staff.id = sessions.staff_id
     LEFT JOIN stations ON stations.staff_id = staff.id
     WHERE sessions.token_hash = $1 AND sessions.expires_at > $2`,
    [tokenHash, now],
  );
  return rows[0] ?? null;
}
