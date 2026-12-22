// The queue rules use the newest 30 real visits. Some of these are left out for being too
// short or too long, so a few more are read.
const VISITS_TO_READ = 60;

/**
 * The lengths of the last finished visits at one station in minutes, newest first.
 * For a doctor, `isFollowUp` chooses between new visits and those that need less time:
 * follow-ups, and patients who come back with a report. For a desk it is null.
 */
export async function findPastMinutes(db, { stationId, isFollowUp }) {
  const { rows } = await db.query(
    `SELECT extract(epoch FROM finished_at - coalesce(started_at, called_at))::float / 60 AS minutes
     FROM stops
     JOIN tickets ON tickets.id = stops.ticket_id
     WHERE stops.station_id = $1 AND stops.status = 'done'
       AND ($2::boolean IS NULL OR $2 = (tickets.kind = 'follow_up' OR EXISTS (
         SELECT 1 FROM stops AS earlier
         WHERE earlier.ticket_id = stops.ticket_id AND earlier.id < stops.id
           AND earlier.department_id = stops.department_id AND earlier.status = 'done'
       )))
     ORDER BY finished_at DESC
     LIMIT ${VISITS_TO_READ}`,
    [stationId, isFollowUp],
  );
  return rows.map(({ minutes }) => minutes);
}
