/**
 * The numbers of today, without anyone's name. A wait begins when the patient joined their first
 * line of the visit, usually at a payment window. `checked_in_at` is not used, because "Put back"
 * changes it. A wait ends when a doctor calls them for the first time, so coming back from the
 * lab does not count again. The waits are in minutes, and null when there are none.
 */
export async function findTodaysNumbers(db, { today, now }) {
  const { rows } = await db.query(
    `WITH visits AS (
       SELECT tickets.patient_id,
         min(stops.joined_at) AS came_at,
         min(stops.called_at) FILTER (WHERE departments.kind = 'clinic') AS called_at,
         bool_or(stops.status = 'waiting') AS is_waiting
       FROM tickets
       JOIN stops ON stops.ticket_id = tickets.id
       JOIN departments ON departments.id = stops.department_id
       WHERE tickets.visit_date = $1 AND tickets.status <> 'cancelled'
       GROUP BY tickets.id
     )
     SELECT
       count(DISTINCT patient_id)::integer AS "patientCount",
       count(DISTINCT patient_id) FILTER (WHERE is_waiting)::integer AS "waitingCount",
       (extract(epoch FROM avg(called_at - came_at)) / 60)::float AS "averageWait",
       (extract(epoch FROM max($2 - came_at) FILTER (WHERE is_waiting AND called_at IS NULL)) / 60)
         ::float AS "longestWait"
     FROM visits`,
    [today, new Date(now)],
  );
  return rows[0];
}
