/**
 * Puts a ticket in a line and returns the new stop's id.
 * `stationId` is null when nobody is available yet.
 * The times may be Date objects or the milliseconds that the algorithms return.
 */
export async function insertStop(db, stop) {
  const { rows } = await db.query(
    `INSERT INTO stops (ticket_id, department_id, station_id, joined_at, sort_time, due_at,
       has_head_start, can_move, predicted_minutes)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     RETURNING id`,
    [
      stop.ticketId,
      stop.departmentId,
      stop.stationId,
      new Date(stop.joinedAt),
      new Date(stop.sortTime),
      stop.dueAt === null ? null : new Date(stop.dueAt),
      stop.hasHeadStart,
      stop.canMove,
      stop.predictedMinutes,
    ],
  );
  return rows[0].id;
}

/**
 * Moves a waiting patient to another station and remembers the old one, for undo.
 * Returns false if they are no longer waiting.
 */
export async function moveStop(db, stopId, stationId) {
  const { rowCount } = await db.query(
    `UPDATE stops SET previous_station_id = station_id, station_id = $2
     WHERE id = $1 AND status = 'waiting'`,
    [stopId, stationId],
  );
  return rowCount === 1;
}

/**
 * Everyone waiting, called or being seen in a department, in the order they joined.
 * Only doctors press Start. At a desk, the work starts when the patient is called.
 */
export async function findOpenStops(db, departmentId) {
  const { rows } = await db.query(
    `SELECT
       stops.id,
       stops.station_id AS "stationId",
       stops.status,
       stops.sort_time AS "sortTime",
       stops.due_at AS "dueAt",
       stops.can_move AS "canMove",
       stops.predicted_minutes AS "predictedMinutes",
       CASE WHEN departments.kind = 'clinic' THEN stops.started_at ELSE stops.called_at END
         AS "startedAt"
     FROM stops
     JOIN departments ON departments.id = stops.department_id
     WHERE stops.department_id = $1 AND stops.status IN ('waiting', 'called', 'serving')
     ORDER BY stops.id`,
    [departmentId],
  );
  return rows;
}

/**
 * Lets the people in a doctor's line move to another doctor, except those who need this one:
 * follow-ups, and patients who come back with a report.
 */
export async function freeLineOfDoctor(db, stationId) {
  await db.query(
    `UPDATE stops SET can_move = true
     FROM tickets
     WHERE tickets.id = stops.ticket_id AND stops.station_id = $1 AND stops.status = 'waiting'
       AND NOT (tickets.kind = 'follow_up' AND tickets.department_id = stops.department_id)
       AND NOT EXISTS (
         SELECT 1 FROM stops AS earlier
         WHERE earlier.ticket_id = stops.ticket_id AND earlier.status = 'done'
           AND earlier.department_id = stops.department_id
       )`,
    [stationId],
  );
}
