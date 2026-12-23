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

/** Removes the return visit that a saved visit booked, if it booked one. */
export async function deleteBookedReturn(db, { id, patientId, stationId }) {
  await db.query(
    `DELETE FROM appointments USING consultations
     WHERE consultations.stop_id = $1 AND appointments.patient_id = $2
       AND appointments.station_id = $3 AND appointments.status = 'booked'
       AND (starts_at AT TIME ZONE 'Asia/Kathmandu')::date = follow_up_date`,
    [id, patientId, stationId],
  );
}

/**
 * The return visit that this save replaced, or null. `originalId` is the visit that it followed:
 * the one with a late report (`lateReportId`), or else the last one on this ticket that booked.
 */
export async function findReplacedVisit(db, { id, ticketId, stationId }, lateReportId) {
  const { rows } = await db.query(
    `SELECT appointments.id, starts_at AS "startsAt", station_id AS "stationId",
       original.id AS "originalId"
     FROM appointments
     JOIN consultations ON consultations.id = appointments.from_consultation_id
     JOIN LATERAL (
       SELECT coalesce($4, (
         SELECT earlier.id FROM consultations AS earlier
         JOIN stops ON stops.id = earlier.stop_id
         WHERE stops.ticket_id = $2 AND stops.station_id = $3 AND stops.id < $1
           AND earlier.follow_up_date IS NOT NULL
         ORDER BY earlier.id DESC LIMIT 1
       )) AS id
     ) AS original ON original.id IS NOT NULL
     WHERE consultations.stop_id = $1 AND appointments.status = 'cancelled'
     ORDER BY appointments.id LIMIT 1`,
    [id, ticketId, stationId, lateReportId],
  );
  return rows[0] ?? null;
}

/** Books a replaced return visit again. Returns false if someone else has its time now. */
export async function restoreVisit(db, { id, startsAt, stationId, originalId }) {
  const { rowCount } = await db.query(
    `UPDATE appointments SET status = 'booked', from_consultation_id = $2
     WHERE id = $1 AND NOT EXISTS (
       SELECT 1 FROM appointments
       WHERE station_id = $3 AND starts_at = $4 AND status <> 'cancelled'
     )`,
    [id, originalId, stationId, startsAt],
  );
  return rowCount === 1;
}
