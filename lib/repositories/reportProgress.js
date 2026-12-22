/*
 * A report still needs a doctor when nobody of the same clinic has seen the patient again on the
 * same number. `stops` in this text is the visit where the doctor asked for the test.
 */
export const DOCTOR_HAS_NOT_SEEN_IT = `NOT EXISTS (
  SELECT 1 FROM stops AS later
  WHERE later.ticket_id = stops.ticket_id AND later.department_id = stops.department_id
    AND later.id > stops.id AND later.status = 'done'
)`;

/**
 * True for a row of `tickets` whose tests are at the lab, or are ready but not seen by a doctor.
 * Such a patient must be able to come back.
 */
export const NEEDS_RETURN_VISIT = `EXISTS (
  SELECT 1 FROM stops
  JOIN consultations ON consultations.stop_id = stops.id
  JOIN lab_orders ON lab_orders.consultation_id = consultations.id
  WHERE stops.ticket_id = tickets.id AND lab_orders.status <> 'ordered'
    AND ${DOCTOR_HAS_NOT_SEEN_IT}
)`;

/** The same question for one ticket. */
export async function needsReturnVisit(db, ticketId) {
  const { rowCount } = await db.query(
    `SELECT 1 FROM tickets WHERE id = $1 AND ${NEEDS_RETURN_VISIT}`,
    [ticketId],
  );
  return rowCount === 1;
}

/**
 * How far the tests of a ticket are, and the doctor who must see them. Null when there are none.
 * `missingCount` is how many reports are not here yet, and `readyOn` is the last day of those.
 * Before the lab has a sample there is no `readyOn`, only the `mostUsualDays` of the tests.
 */
export async function findReportProgress(db, ticketId) {
  const { rows } = await db.query(
    `SELECT
       consultations.id AS "consultationId",
       stops.id AS "stopId",
       stops.department_id AS "departmentId",
       stops.station_id AS "stationId",
       stations.name AS "doctorName",
       (count(*) FILTER (WHERE lab_orders.status <> 'reported'))::integer AS "missingCount",
       max(expected_on) FILTER (WHERE lab_orders.status <> 'reported') AS "readyOn",
       max(usual_days) AS "mostUsualDays"
     FROM stops
     JOIN stations ON stations.id = stops.station_id
     JOIN consultations ON consultations.stop_id = stops.id
     JOIN lab_orders ON lab_orders.consultation_id = consultations.id
     JOIN tests ON tests.id = lab_orders.test_id
     WHERE stops.ticket_id = $1 AND ${DOCTOR_HAS_NOT_SEEN_IT}
     GROUP BY consultations.id, stops.id, stations.name
     ORDER BY stops.id DESC
     LIMIT 1`,
    [ticketId],
  );
  return rows[0] ?? null;
}
