/*
 * The changes that take back a saved visit. Like the others, each returns false when the row
 * was no longer in the state that it expects.
 */

/** The last visit that a doctor saved, or null. A patient who never came is not one. */
export async function findLastSavedStopId(db, stationId) {
  const { rows } = await db.query(
    `SELECT id FROM stops WHERE station_id = $1 AND status = 'done'
     ORDER BY finished_at DESC, id DESC LIMIT 1`,
    [stationId],
  );
  return rows[0]?.id ?? null;
}

/** Where the patient went after this stop, or null if they went home. */
export async function findNextStopId(db, { id, ticketId }) {
  const { rows } = await db.query(
    'SELECT id FROM stops WHERE ticket_id = $1 AND id > $2 ORDER BY id LIMIT 1',
    [ticketId, id],
  );
  return rows[0]?.id ?? null;
}

/** Removes a stop where the patient only waited. */
export async function deleteWaitingStop(db, id) {
  const { rowCount } = await db.query(`DELETE FROM stops WHERE id = $1 AND status = 'waiting'`, [
    id,
  ]);
  return rowCount === 1;
}

/** Puts the patient of a saved visit back with the doctor. */
export async function reopenStop(db, id) {
  const { rowCount } = await db.query(
    `UPDATE stops SET status = 'serving', finished_at = NULL WHERE id = $1 AND status = 'done'`,
    [id],
  );
  return rowCount === 1;
}

/** Puts a called patient back where they waited before the call, at the same place. */
export async function uncallStop(db, id, stationId) {
  const { rowCount } = await db.query(
    `UPDATE stops SET status = 'waiting', called_at = NULL, station_id = $2
     WHERE id = $1 AND status = 'called'`,
    [id, stationId],
  );
  return rowCount === 1;
}
