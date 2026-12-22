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
