/*
 * People who are in no line because a doctor has gone home. They stay in none until they choose
 * another doctor or another day. No column says so: an active ticket that is in no line waits for
 * a report, or for this choice.
 *
 * It also finds those who wait in a clinic without a doctor, with their place as `waitingStopId`.
 * They have this choice only while no doctor of the clinic is here, which SQL cannot tell. So use
 * lib/services/tickets/findChoices.js, and never these queries alone.
 *
 * `departmentId` is the clinic they need: where they paid and were not in the line yet, or else
 * the last one. A follow-up, and someone with a report, needs their own doctor. That is
 * `stationId`. It is null for the others, who can see anyone there.
 * `leftStopId` is their place in the line of that doctor, which they get back. It is null for
 * someone who was not in the line yet. `consultationId` is their visit in this clinic today,
 * `reportedAt` is when their last report came, and `sentAt` when a doctor sent them here.
 */
const TICKETS_TO_CHOOSE = `
  SELECT tickets.id AS "ticketId", tickets.code, patients.id AS "patientId",
    patients.name AS "patientName",
    clinic.id AS "departmentId", clinic.name AS "departmentName",
    own_doctor.id AS "stationId", own_doctor.name AS "doctorName",
    CASE WHEN last_doctor.status = 'cancelled' THEN last_doctor.id END AS "leftStopId",
    CASE WHEN last_doctor.status = 'waiting' THEN last_doctor.id END AS "waitingStopId",
    last_doctor.finished_at AS "sentAt",
    seen.id AS "consultationId",
    (
      SELECT max(reported_at) FROM lab_orders WHERE consultation_id = seen.id
    ) AS "reportedAt"
  FROM tickets
  JOIN patients ON patients.id = tickets.patient_id
  LEFT JOIN appointments ON appointments.id = tickets.appointment_id
  LEFT JOIN LATERAL (
    SELECT stops.* FROM stops
    JOIN departments ON departments.id = stops.department_id
    WHERE stops.ticket_id = tickets.id AND departments.kind = 'clinic'
    ORDER BY stops.id DESC LIMIT 1
  ) AS last_doctor ON true
  LEFT JOIN LATERAL (
    SELECT department_id FROM payments
    WHERE payments.ticket_id = tickets.id AND reason = 'ticket' AND status IN ('paid', 'free')
      AND NOT EXISTS (
        SELECT 1 FROM stops
        WHERE stops.ticket_id = tickets.id AND stops.department_id = payments.department_id
      )
    ORDER BY payments.id DESC LIMIT 1
  ) AS paid ON true
  JOIN departments AS clinic ON clinic.id =
    coalesce(paid.department_id, last_doctor.department_id, tickets.department_id)
  LEFT JOIN LATERAL (
    SELECT consultations.id FROM consultations
    JOIN stops ON stops.id = consultations.stop_id
    WHERE stops.ticket_id = tickets.id AND stops.department_id = clinic.id
    ORDER BY consultations.id DESC LIMIT 1
  ) AS seen ON true
  LEFT JOIN stations AS own_doctor ON
    own_doctor.department_id = clinic.id
    AND own_doctor.id = coalesce(last_doctor.station_id, appointments.station_id)
    AND (seen.id IS NOT NULL
      OR (tickets.kind = 'follow_up' AND tickets.department_id = clinic.id))
  WHERE tickets.status = 'active'
    AND NOT EXISTS (
      SELECT 1 FROM stops
      JOIN departments ON departments.id = stops.department_id
      WHERE stops.ticket_id = tickets.id AND stops.status IN ('waiting', 'called', 'serving')
        AND (stops.station_id IS NOT NULL OR departments.kind <> 'clinic')
    )
    AND NOT EXISTS (
      SELECT 1 FROM stops
      JOIN consultations ON consultations.stop_id = stops.id
      JOIN lab_orders ON lab_orders.consultation_id = consultations.id
      WHERE stops.ticket_id = tickets.id AND lab_orders.status <> 'reported'
    )`;

/** Everyone who may have to choose. */
export async function findAllChoices(db) {
  const { rows } = await db.query(`${TICKETS_TO_CHOOSE} ORDER BY tickets.checked_in_at`);
  return rows;
}

/** The same for one ticket, or null. */
export async function findChoice(db, ticketId) {
  const { rows } = await db.query(`${TICKETS_TO_CHOOSE} AND tickets.id = $1`, [ticketId]);
  return rows[0] ?? null;
}
