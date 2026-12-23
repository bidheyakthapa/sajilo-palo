/*
 * People whose own doctor has gone home. They are in no line until they choose another doctor
 * or another day. No column says so: an active ticket that is in no line waits for a report,
 * or for this choice. `leftStopId` is their place in the line of that doctor, which they get back.
 * It is null for someone who was not in the line yet. `reportedAt` is when their last report came.
 */
const TICKETS_TO_CHOOSE = `
  SELECT tickets.id AS "ticketId", tickets.code, patients.id AS "patientId",
    patients.name AS "patientName",
    stations.id AS "stationId", stations.department_id AS "departmentId",
    CASE WHEN last_doctor.status = 'cancelled' THEN last_doctor.id END AS "leftStopId",
    (
      SELECT max(reported_at) FROM stops
      JOIN consultations ON consultations.stop_id = stops.id
      JOIN lab_orders ON lab_orders.consultation_id = consultations.id
      WHERE stops.ticket_id = tickets.id
    ) AS "reportedAt",
    stations.name AS "doctorName",
    (
      SELECT consultations.id FROM consultations
      JOIN stops ON stops.id = consultations.stop_id
      WHERE stops.ticket_id = tickets.id ORDER BY consultations.id DESC LIMIT 1
    ) AS "consultationId"
  FROM tickets
  JOIN patients ON patients.id = tickets.patient_id
  LEFT JOIN appointments ON appointments.id = tickets.appointment_id
  LEFT JOIN LATERAL (
    SELECT stops.* FROM stops
    JOIN departments ON departments.id = stops.department_id
    WHERE stops.ticket_id = tickets.id AND departments.kind = 'clinic'
    ORDER BY stops.id DESC LIMIT 1
  ) AS last_doctor ON true
  -- Someone who has only paid was in no doctor's line yet, so the appointment says who it is.
  JOIN stations ON stations.id = coalesce(last_doctor.station_id, appointments.station_id)
  WHERE tickets.status = 'active'
    AND NOT EXISTS (
      SELECT 1 FROM stops
      WHERE stops.ticket_id = tickets.id AND stops.status IN ('waiting', 'called', 'serving')
    )
    AND NOT EXISTS (
      SELECT 1 FROM stops
      JOIN consultations ON consultations.stop_id = stops.id
      JOIN lab_orders ON lab_orders.consultation_id = consultations.id
      WHERE stops.ticket_id = tickets.id AND lab_orders.status <> 'reported'
    )`;

/** Everyone who must choose, for reception. */
export async function findAllChoices(db) {
  const { rows } = await db.query(`${TICKETS_TO_CHOOSE} ORDER BY tickets.checked_in_at`);
  return rows;
}

/** The choice that one patient must make, or null. */
export async function findChoice(db, ticketId) {
  const { rows } = await db.query(`${TICKETS_TO_CHOOSE} AND tickets.id = $1`, [ticketId]);
  return rows[0] ?? null;
}
