const MOST_VISITS = 30;

/**
 * The visits of an account in which a doctor saw the patient, the newest first. `doctorName` is
 * the last doctor who saw them. A visit that waits for a report is in the list too.
 */
export async function findPastVisits(db, accountId) {
  const { rows } = await db.query(
    `SELECT tickets.id, tickets.status, tickets.visit_date AS "visitDate",
       departments.name AS "departmentName", patients.name AS "patientName",
       seen.doctor_name AS "doctorName"
     FROM tickets
     JOIN patients ON patients.id = tickets.patient_id
     JOIN departments ON departments.id = tickets.department_id
     JOIN LATERAL (
       SELECT stations.name AS doctor_name
       FROM stops
       JOIN consultations ON consultations.stop_id = stops.id
       JOIN stations ON stations.id = stops.station_id
       WHERE stops.ticket_id = tickets.id
       ORDER BY stops.id DESC
       LIMIT 1
     ) AS seen ON true
     WHERE patients.account_id = $1 AND tickets.status IN ('done', 'waiting_report')
     ORDER BY tickets.checked_in_at DESC
     LIMIT ${MOST_VISITS}`,
    [accountId],
  );
  return rows;
}
