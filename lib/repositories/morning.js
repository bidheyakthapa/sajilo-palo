/*
 * What the first request of a new day tidies up. "Yesterday" here is any day that is not today.
 */

/** Takes everyone from yesterday out of the lines. */
export async function cancelOldStops(db, today) {
  await db.query(
    `UPDATE stops SET status = 'cancelled'
     FROM tickets
     WHERE tickets.id = stops.ticket_id AND tickets.visit_date <> $1
       AND stops.status IN ('waiting', 'called', 'serving')`,
    [today],
  );
}

/**
 * Closes the tickets that were still going on. If the lab has a sample but no report yet, the
 * ticket waits for it. Otherwise the visit is done if a doctor saw the patient, or missed if not.
 */
export async function closeOldTickets(db, today) {
  await db.query(
    `UPDATE tickets SET status = CASE
       WHEN EXISTS (
         SELECT 1 FROM stops
         JOIN consultations ON consultations.stop_id = stops.id
         JOIN lab_orders ON lab_orders.consultation_id = consultations.id
         WHERE stops.ticket_id = tickets.id AND lab_orders.status = 'sampled'
       ) THEN 'waiting_report'
       WHEN EXISTS (
         SELECT 1 FROM stops
         JOIN consultations ON consultations.stop_id = stops.id
         WHERE stops.ticket_id = tickets.id
       ) THEN 'done'
       ELSE 'missed' END
     WHERE status = 'active' AND visit_date <> $1`,
    [today],
  );
}

/** Closes tickets whose patient never came back for a slow report. */
export async function closeForgottenReports(db, today, daysToWait) {
  await db.query(
    `UPDATE tickets SET status = 'done'
     WHERE status = 'waiting_report' AND visit_date < $1::date - $2::integer`,
    [today, daysToWait],
  );
}

/** Marks appointments that nobody came for. */
export async function missOldAppointments(db, today) {
  await db.query(
    `UPDATE appointments SET status = 'missed'
     WHERE status = 'booked' AND (starts_at AT TIME ZONE 'Asia/Kathmandu')::date < $1`,
    [today],
  );
}

/** Frees every desk, and opens every doctor who closed or was on a break. */
export async function resetStations(db) {
  await db.query(
    `UPDATE stations SET
       status = CASE WHEN departments.kind = 'clinic' THEN 'open' ELSE 'closed' END,
       status_until = NULL,
       staff_id = CASE WHEN departments.kind = 'clinic' THEN staff_id END
     FROM departments
     WHERE departments.id = stations.department_id`,
  );
}
