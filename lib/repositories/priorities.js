/** Says whether reception has seen a card for this patient that still counts today. */
export async function hasPriority(db, patientId, today) {
  const { rowCount } = await db.query(
    `SELECT 1 FROM priorities
     WHERE patient_id = $1 AND removed_at IS NULL AND (valid_until IS NULL OR valid_until >= $2)
     LIMIT 1`,
    [patientId, today],
  );
  return rowCount === 1;
}

/** Saves that a staff member has seen a card. `kind` is 'senior' or 'disability'. */
export async function insertPriority(db, { patientId, kind, staffId }) {
  await db.query('INSERT INTO priorities (patient_id, kind, verified_by) VALUES ($1, $2, $3)', [
    patientId,
    kind,
    staffId,
  ]);
}

/** Takes the cards of a patient away. The rows stay, to show who did what. */
export async function removePriorities(db, patientId, time) {
  await db.query(
    'UPDATE priorities SET removed_at = $2 WHERE patient_id = $1 AND removed_at IS NULL',
    [patientId, new Date(time)],
  );
}
