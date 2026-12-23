/**
 * The rule for a card that still counts, for use inside another query. `patientId` is SQL, never
 * something that a person typed. The query must give today's date as $2.
 */
export const hasCard = (patientId) => `EXISTS (
  SELECT 1 FROM priorities
  WHERE priorities.patient_id = ${patientId} AND removed_at IS NULL
    AND (valid_until IS NULL OR valid_until >= $2::date)
)`;

/** Says whether reception has seen a card for this patient that still counts today. */
export async function hasPriority(db, patientId, today) {
  const { rows } = await db.query(`SELECT ${hasCard('$1::integer')} AS "hasCard"`, [
    patientId,
    today,
  ]);
  return rows[0].hasCard;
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
