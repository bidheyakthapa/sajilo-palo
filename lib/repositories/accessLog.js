/** Writes down that a staff member opened a patient's record. `action` says what they opened. */
export async function insertAccess(db, { staffId, patientId, action, time }) {
  await db.query(
    'INSERT INTO access_log (staff_id, patient_id, action, at) VALUES ($1, $2, $3, $4)',
    [staffId, patientId, action, new Date(time)],
  );
}
