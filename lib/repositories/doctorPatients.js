import { hasNewReport } from '@/lib/repositories/reportProgress';

/*
 * What a doctor sees about the people in their line and those waiting for a report.
 */

/** Who is behind each of these stops, and why they came. The order is not kept. */
export async function findPatientsOfStops(db, stopIds, today) {
  const { rows } = await db.query(
    `SELECT here.id AS "stopId", here.ticket_id AS "ticketId", tickets.code,
       -- A follow-up that another doctor sees is saved as a booking, but is still a follow-up.
       coalesce(appointments.kind, tickets.kind) AS kind,
       patients.id AS "patientId", patients.name, patients.birth_year AS "birthYear",
       appointments.starts_at AS "appointmentAt",
       -- The last doctor they saw today: of this department, or the one who sent them here.
       (last_seen.department_id = here.department_id) IS TRUE OR report.id IS NOT NULL AS "isBack",
       report.id AS "reportConsultationId",
       CASE WHEN last_seen.department_id <> here.department_id THEN last_seen.name END
         AS "sentFrom",
       (
         SELECT priorities.kind FROM priorities
         WHERE priorities.patient_id = patients.id AND removed_at IS NULL
           AND (valid_until IS NULL OR valid_until >= $2)
         LIMIT 1
       ) AS "cardKind"
     FROM stops AS here
     JOIN tickets ON tickets.id = here.ticket_id
     JOIN patients ON patients.id = tickets.patient_id
     LEFT JOIN LATERAL (
       SELECT earlier.department_id, departments.name FROM stops AS earlier
       JOIN departments ON departments.id = earlier.department_id
       WHERE earlier.ticket_id = here.ticket_id AND earlier.id < here.id
         AND earlier.status = 'done' AND departments.kind = 'clinic'
       ORDER BY earlier.id DESC LIMIT 1
     ) AS last_seen ON true
     LEFT JOIN appointments ON appointments.id = tickets.appointment_id
     -- A report from an earlier day, which they came back for.
     LEFT JOIN LATERAL (
       SELECT consultations.id FROM consultations
       JOIN stops ON stops.id = consultations.stop_id
       WHERE consultations.id = appointments.from_consultation_id
         AND stops.department_id = here.department_id AND ${hasNewReport('here.id')}
     ) AS report ON true
     WHERE here.id = ANY($1)`,
    [stopIds, today],
  );
  return rows;
}

/**
 * Everyone who still waits for a report that this doctor asked for, the longest first.
 * `comesBackToday` is true for those who stay in the hospital until the report is there.
 */
export async function findWaitingForReport(db, stationId, today) {
  const { rows } = await db.query(
    `SELECT tickets.id AS "ticketId", tickets.code, tickets.visit_date AS "visitDate",
       patients.id AS "patientId", patients.name, patients.birth_year AS "birthYear",
       count(*)::integer AS "testCount",
       (count(*) FILTER (WHERE lab_orders.status = 'reported'))::integer AS "readyCount",
       max(expected_on) AS "expectedOn",
       tickets.status = 'active' AND max(coalesce(expected_on, $2::date + usual_days))
         FILTER (WHERE lab_orders.status <> 'reported') <= $2::date AS "comesBackToday"
     FROM lab_orders
     JOIN tests ON tests.id = lab_orders.test_id
     JOIN consultations ON consultations.id = lab_orders.consultation_id
     JOIN stops ON stops.id = consultations.stop_id
     JOIN tickets ON tickets.id = stops.ticket_id
     JOIN patients ON patients.id = tickets.patient_id
     WHERE stops.station_id = $1 AND tickets.status IN ('active', 'waiting_report')
     GROUP BY tickets.id, patients.id
     HAVING count(*) FILTER (WHERE lab_orders.status <> 'reported') > 0
     ORDER BY tickets.visit_date, tickets.number`,
    [stationId, today],
  );
  return rows;
}
