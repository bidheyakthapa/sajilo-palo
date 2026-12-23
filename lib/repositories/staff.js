import { deleteSessionsOfStaff } from '@/lib/repositories/sessions';

/**
 * A staff member by number, or null. Another try for them waits until this one is counted.
 * NO KEY still lets other rows point to them, such as the desk they pick at that moment.
 */
export async function lockStaffMember(db, staffNo) {
  const { rows } = await db.query(
    `SELECT id, pin_hash AS "pinHash", wrong_pins AS "wrongPins", locked_until AS "lockedUntil"
     FROM staff WHERE staff_no = $1 FOR NO KEY UPDATE`,
    [staffNo],
  );
  return rows[0] ?? null;
}

export async function saveWrongPins(db, staffId, { wrongPins, lockedUntil }) {
  await db.query('UPDATE staff SET wrong_pins = $2, locked_until = $3 WHERE id = $1', [
    staffId,
    wrongPins,
    lockedUntil,
  ]);
}

/*
 * Someone who has left is blocked. No PIN gives the text 'blocked', so nobody can sign in with it.
 */

/** Everyone except the doctors, who have their own page. Those who left come last. */
export async function findOtherStaff(db) {
  const { rows } = await db.query(
    `SELECT staff.id, staff_no AS "staffNo", staff.name, role,
       pin_hash = 'blocked' AS "isBlocked", stations.name AS "deskName"
     FROM staff
     LEFT JOIN stations ON stations.staff_id = staff.id
     WHERE role <> 'doctor'
     ORDER BY pin_hash = 'blocked', staff_no`,
  );
  return rows;
}

/** Adds someone and returns their id, or null when the staff number is taken. */
export async function insertStaff(db, { staffNo, name, role, pinHash, departmentId = null }) {
  const { rows } = await db.query(
    `INSERT INTO staff (staff_no, name, role, pin_hash, department_id)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (staff_no) DO NOTHING RETURNING id`,
    [staffNo, name, role, pinHash, departmentId],
  );
  return rows[0]?.id ?? null;
}

export async function findStaffName(db, staffNo) {
  const { rows } = await db.query('SELECT name FROM staff WHERE staff_no = $1', [staffNo]);
  return rows[0].name;
}

/** One staff member, or null. Signing in takes the same lock, so nobody slips in meanwhile. */
export async function lockStaffById(db, id) {
  const { rows } = await db.query(
    `SELECT id, name, role, pin_hash = 'blocked' AS "isBlocked"
     FROM staff WHERE id = $1 FOR NO KEY UPDATE`,
    [id],
  );
  return rows[0] ?? null;
}

/** Locks every admin who can still sign in, and returns their ids. */
export async function lockActiveAdmins(db) {
  const { rows } = await db.query(
    `SELECT id FROM staff WHERE role = 'admin' AND pin_hash <> 'blocked'
     ORDER BY id FOR NO KEY UPDATE`,
  );
  return rows.map(({ id }) => id);
}

/**
 * Saves a new PIN, and forgets the wrong tries so that it works at once. Everyone who signed in
 * with the old PIN is signed out, because it may be known to someone else.
 */
export async function savePin(db, id, pinHash) {
  await db.query(
    'UPDATE staff SET pin_hash = $2, wrong_pins = 0, locked_until = NULL WHERE id = $1',
    [id, pinHash],
  );
  await deleteSessionsOfStaff(db, id);
}

/** Signs someone out everywhere and lets no PIN work any more. */
export async function blockStaffMember(db, id) {
  await db.query(`UPDATE staff SET pin_hash = 'blocked' WHERE id = $1`, [id]);
  await deleteSessionsOfStaff(db, id);
}

export async function isBlocked(db, id) {
  const { rows } = await db.query(
    `SELECT pin_hash = 'blocked' AS "isBlocked" FROM staff WHERE id = $1`,
    [id],
  );
  return rows[0].isBlocked;
}
