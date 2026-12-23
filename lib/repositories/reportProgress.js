/*
 * In these texts, `stops` and `consultations` are the visit where the doctor asked for the tests.
 */

/**
 * True when a doctor has seen the patient since a moment, on the same ticket or on one that
 * follows this visit. Seen means that the doctor pressed Start. Waiting or being called is not
 * enough. `exceptStopId` is a visit that does not count. Both are SQL, and never something that a
 * person typed.
 */
export const seenByDoctorSince = (moment, exceptStopId = 'NULL') => `EXISTS (
  SELECT 1 FROM stops AS seen
  JOIN tickets AS seen_ticket ON seen_ticket.id = seen.ticket_id
  LEFT JOIN appointments AS follow_up ON follow_up.id = seen_ticket.appointment_id
  WHERE seen.id > stops.id AND seen.department_id = stops.department_id
    AND (seen.ticket_id = stops.ticket_id
      OR follow_up.from_consultation_id = consultations.id)
    AND seen.started_at >= ${moment} AND seen.id IS DISTINCT FROM ${exceptStopId}
)`;

const LAST_REPORT_AT = `(
  SELECT max(reported_at) FROM lab_orders AS arrived
  WHERE arrived.consultation_id = consultations.id
)`;

/**
 * True when this visit has a report that no doctor has seen yet. The visit that is going on now
 * does not count, so its doctor still has the report after pressing Start.
 */
export const hasNewReport = (currentStopId) => `(
  EXISTS (
    SELECT 1 FROM lab_orders AS here_now
    WHERE here_now.consultation_id = consultations.id AND here_now.status = 'reported'
  )
  AND NOT ${seenByDoctorSince(LAST_REPORT_AT, currentStopId)}
)`;

/**
 * The rule for the free return visit, written once: a visit needs its return while a report is
 * missing, or while no doctor has seen the patient since the last report arrived.
 */
export const WAITS_FOR_DOCTOR = `(
  EXISTS (
    SELECT 1 FROM lab_orders AS missing
    WHERE missing.consultation_id = consultations.id AND missing.status <> 'reported'
  )
  OR NOT ${seenByDoctorSince(LAST_REPORT_AT)}
)`;

/** The same rule for a row of `tickets`. It counts from the moment the lab has a sample. */
export const NEEDS_RETURN_VISIT = `EXISTS (
  SELECT 1 FROM stops
  JOIN consultations ON consultations.stop_id = stops.id
  JOIN lab_orders ON lab_orders.consultation_id = consultations.id
  WHERE stops.ticket_id = tickets.id AND lab_orders.status <> 'ordered' AND ${WAITS_FOR_DOCTOR}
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
 * How far the tests of a ticket are, and the doctor who must see them. Null when there are none,
 * or when a doctor has seen them.
 * `missingCount` is how many reports are not here yet, and `readyOn` is the last day of those.
 * `reportedAt` is when the last report came.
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
       max(reported_at) AS "reportedAt",
       max(usual_days) AS "mostUsualDays"
     FROM stops
     JOIN stations ON stations.id = stops.station_id
     JOIN consultations ON consultations.stop_id = stops.id
     JOIN lab_orders ON lab_orders.consultation_id = consultations.id
     JOIN tests ON tests.id = lab_orders.test_id
     WHERE stops.ticket_id = $1 AND ${WAITS_FOR_DOCTOR}
     GROUP BY consultations.id, stops.id, stations.name
     ORDER BY stops.id DESC
     LIMIT 1`,
    [ticketId],
  );
  return rows[0] ?? null;
}
