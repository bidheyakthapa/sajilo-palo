const MOST_VISITS = 30;

/**
 * The visits of an account in which a doctor saw the patient, the newest first. `doctorName` is
 * the last doctor who saw them, and `summary` is what that doctor wrote for the patient. A visit
 * that waits for a report is in the list too. What was saved after `savedBefore` is left out,
 * because the doctor can still take it back.
 */
export async function findPastVisits(db, { accountId, savedBefore }) {
  const { rows } = await db.query(
    `SELECT tickets.id, tickets.status, tickets.visit_date AS "visitDate",
       departments.name AS "departmentName", patients.name AS "patientName",
       seen.doctor_name AS "doctorName", seen.patient_summary AS summary
     FROM tickets
     JOIN patients ON patients.id = tickets.patient_id
     JOIN departments ON departments.id = tickets.department_id
     JOIN LATERAL (
       SELECT stations.name AS doctor_name, patient_summary, finished_at
       FROM stops
       JOIN consultations ON consultations.stop_id = stops.id
       JOIN stations ON stations.id = stops.station_id
       WHERE stops.ticket_id = tickets.id
       ORDER BY stops.id DESC
       LIMIT 1
     ) AS seen ON seen.finished_at <= $2
     WHERE patients.account_id = $1 AND tickets.status IN ('done', 'waiting_report')
     ORDER BY tickets.checked_in_at DESC
     LIMIT ${MOST_VISITS}`,
    [accountId, savedBefore],
  );
  return rows;
}
