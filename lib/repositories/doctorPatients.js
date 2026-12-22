/*
 * What a doctor sees about the people in their line and those waiting for a report.
 */

/** Who is behind each of these stops, and why they came. The order is not kept. */
export async function findPatientsOfStops(db, stopIds, today) {
  const { rows } = await db.query(
    `SELECT stops.id AS "stopId", stops.ticket_id AS "ticketId", tickets.code,
       -- A follow-up that another doctor sees is saved as a booking, but is still a follow-up.
       coalesce(appointments.kind, tickets.kind) AS kind,
       patients.id AS "patientId", patients.name, patients.birth_year AS "birthYear",
       appointments.starts_at AS "appointmentAt",
       CASE WHEN tickets.department_id <> stops.department_id THEN departments.name END
         AS "sentFrom",
       EXISTS (
         SELECT 1 FROM stops AS earlier
         WHERE earlier.ticket_id = stops.ticket_id AND earlier.status = 'done'
           AND earlier.department_id = stops.department_id
       ) AS "isBack",
       (
         SELECT priorities.kind FROM priorities
         WHERE priorities.patient_id = patients.id AND removed_at IS NULL
           AND (valid_until IS NULL OR valid_until >= $2)
         LIMIT 1
       ) AS "cardKind"
     FROM stops
     JOIN tickets ON tickets.id = stops.ticket_id
     JOIN patients ON patients.id = tickets.patient_id
     JOIN departments ON departments.id = tickets.department_id
     LEFT JOIN appointments ON appointments.id = tickets.appointment_id
     WHERE stops.id = ANY($1)`,
    [stopIds, today],
  );
  return rows;
}

/** Everyone who still waits for a report that this doctor asked for, the longest first. */
export async function findWaitingForReport(db, stationId) {
  const { rows } = await db.query(
    `SELECT tickets.id AS "ticketId", tickets.code, tickets.visit_date AS "visitDate",
       patients.id AS "patientId", patients.name, patients.birth_year AS "birthYear",
       count(*)::integer AS "testCount",
       (count(*) FILTER (WHERE lab_orders.status = 'reported'))::integer AS "readyCount",
       max(expected_on) AS "expectedOn"
     FROM lab_orders
     JOIN consultations ON consultations.id = lab_orders.consultation_id
     JOIN stops ON stops.id = consultations.stop_id
     JOIN tickets ON tickets.id = stops.ticket_id
     JOIN patients ON patients.id = tickets.patient_id
     WHERE stops.station_id = $1 AND tickets.status IN ('active', 'waiting_report')
     GROUP BY tickets.id, patients.id
     HAVING count(*) FILTER (WHERE lab_orders.status <> 'reported') > 0
     ORDER BY tickets.visit_date, tickets.number`,
    [stationId],
  );
  return rows;
}

/** Says whether this patient is in the doctor's line, or was seen by them before. */
export async function isPatientOfDoctor(db, patientId, stationId) {
  const { rowCount } = await db.query(
    `SELECT 1 FROM stops JOIN tickets ON tickets.id = stops.ticket_id
     WHERE tickets.patient_id = $1 AND stops.station_id = $2 LIMIT 1`,
    [patientId, stationId],
  );
  return rowCount === 1;
}
