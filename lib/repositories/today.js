/**
 * The numbers of today, without anyone's name. A wait begins when the patient joined their first
 * line of the visit, usually at a payment window. For someone who comes before their appointment,
 * it begins at the time of the appointment. `checked_in_at` is not used, because "Put back"
 * changes it. A wait ends when a doctor calls them for the first time, so coming back from the
 * lab does not count again. The waits are in minutes, and null when there are none.
 */
export async function findTodaysNumbers(db, { today, now }) {
  const { rows } = await db.query(
    `WITH visits AS (
       SELECT tickets.patient_id,
         greatest(min(stops.joined_at), appointments.starts_at) AS waits_from,
         min(stops.called_at) FILTER (WHERE departments.kind = 'clinic') AS called_at,
         bool_or(stops.status = 'waiting') AS is_waiting
       FROM tickets
       JOIN stops ON stops.ticket_id = tickets.id
       JOIN departments ON departments.id = stops.department_id
       LEFT JOIN appointments ON appointments.id = tickets.appointment_id
       WHERE tickets.visit_date = $1 AND tickets.status <> 'cancelled'
       GROUP BY tickets.id, appointments.starts_at
     ), waits AS (
       -- Someone who is called before their appointment did not wait.
       SELECT *, greatest(coalesce(called_at, $2) - waits_from, interval '0') AS wait FROM visits
     )
     SELECT
       count(DISTINCT patient_id)::integer AS "patientCount",
       count(DISTINCT patient_id) FILTER (WHERE is_waiting)::integer AS "waitingCount",
       (extract(epoch FROM avg(wait) FILTER (WHERE called_at IS NOT NULL)) / 60)::float
         AS "averageWait",
       (extract(epoch FROM max(wait) FILTER (WHERE is_waiting AND called_at IS NULL)) / 60)::float
         AS "longestWait"
     FROM waits`,
    [today, new Date(now)],
  );
  return rows[0];
}
