/*
 * Lists of old tickets for the people who come back with a report. They only read what the
 * tickets say. Whether a return visit is still free is decided in reportProgress.js alone.
 */

/** True for a row of `tickets` while no visit is booked to come back for its report. */
const HAS_NO_TIME_YET = `NOT EXISTS (
  SELECT 1 FROM stops
  JOIN consultations ON consultations.stop_id = stops.id
  JOIN appointments ON appointments.from_consultation_id = consultations.id
  WHERE stops.ticket_id = tickets.id AND appointments.status = 'booked'
)`;

/**
 * Tickets that wait for a report, where the lab has sent at least one and no return visit is
 * booked. With an empty `search` only people without a phone, because nobody else tells them.
 * Otherwise the patients with this name, phone or number.
 * Whether every report is here is for findReportProgress to say.
 */
export async function findTicketsWithReports(db, search) {
  const { rows } = await db.query(
    `SELECT tickets.id AS "ticketId", tickets.code, tickets.visit_date AS "visitDate",
       patients.name, patients.account_id IS NOT NULL AS "hasPhone"
     FROM tickets
     JOIN patients ON patients.id = tickets.patient_id
     LEFT JOIN accounts ON accounts.id = patients.account_id
     WHERE tickets.status = 'waiting_report'
       AND CASE WHEN $1 = '' THEN patients.account_id IS NULL
         ELSE position(lower($1) IN lower(patients.name)) > 0
           OR position($1 IN accounts.phone) = 1
           OR tickets.code = upper($1) END
       AND EXISTS (
         SELECT 1 FROM stops
         JOIN consultations ON consultations.stop_id = stops.id
         JOIN lab_orders ON lab_orders.consultation_id = consultations.id
         WHERE stops.ticket_id = tickets.id AND lab_orders.status = 'reported'
       )
       AND ${HAS_NO_TIME_YET}
     ORDER BY tickets.visit_date, tickets.id`,
    [search],
  );
  return rows;
}

/** The ids of a patient's tickets that wait for a report and have no time to come back yet. */
export async function findWaitingTicketIds(db, patientId) {
  const { rows } = await db.query(
    `SELECT id FROM tickets
     WHERE patient_id = $1 AND status = 'waiting_report' AND ${HAS_NO_TIME_YET}
     ORDER BY id`,
    [patientId],
  );
  return rows.map(({ id }) => id);
}
