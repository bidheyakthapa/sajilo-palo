/*
 * What happens to a doctor's line when they go home.
 */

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

/** Takes the people who are left out of the line. Their tickets stay active. */
export async function cancelLineOfStation(db, stationId) {
  await db.query(
    `UPDATE stops SET status = 'cancelled' WHERE station_id = $1 AND status = 'waiting'`,
    [stationId],
  );
}

/** Gives someone who was taken out of the line their place back. */
export async function returnToLine(db, stopId) {
  const { rowCount } = await db.query(
    `UPDATE stops SET status = 'waiting' WHERE id = $1 AND status = 'cancelled'`,
    [stopId],
  );
  return rowCount === 1;
}
