import { NEEDS_RETURN_VISIT } from '@/lib/repositories/reportProgress';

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
 * Closes the tickets that were still going on. A ticket waits for the patient to come back when
 * its tests are at the lab, or when a report came too late for the doctor to see it. That also
 * holds for someone who missed their last call. Otherwise the visit is done if a doctor saw the
 * patient, or missed if not. Returns the appointments of the visits that are now missed.
 */
export async function closeOldTickets(db, today) {
  const { rows } = await db.query(
    `UPDATE tickets SET status = CASE
       WHEN ${NEEDS_RETURN_VISIT} THEN 'waiting_report'
       WHEN EXISTS (
         SELECT 1 FROM stops
         JOIN consultations ON consultations.stop_id = stops.id
         WHERE stops.ticket_id = tickets.id
       ) THEN 'done'
       ELSE 'missed' END
     WHERE visit_date <> $1
       AND (status = 'active' OR (status = 'missed' AND ${NEEDS_RETURN_VISIT}))
     RETURNING status, appointment_id AS "appointmentId"`,
    [today],
  );
  return rows
    .filter(({ status, appointmentId }) => status === 'missed' && appointmentId !== null)
    .map(({ appointmentId }) => appointmentId);
}

/**
 * Closes tickets whose patient never came back for a slow report. The days count from the last
 * report, or from the last time they checked in for it, whichever is later. A ticket stays open
 * while a report is missing, and while the patient has a time to come back.
 */
export async function closeForgottenReports(db, today, daysToWait) {
  await db.query(
    `UPDATE tickets SET status = 'done'
     WHERE status = 'waiting_report' AND visit_date < $1::date - $2::integer
       AND NOT EXISTS (
         SELECT 1 FROM stops
         JOIN consultations ON consultations.stop_id = stops.id
         JOIN lab_orders ON lab_orders.consultation_id = consultations.id
         WHERE stops.ticket_id = tickets.id
           AND (
             lab_orders.status = 'sampled'
             OR (reported_at AT TIME ZONE 'Asia/Kathmandu')::date >= $1::date - $2::integer
             OR EXISTS (
               SELECT 1 FROM appointments
               LEFT JOIN tickets AS new_ticket ON new_ticket.appointment_id = appointments.id
               WHERE from_consultation_id = consultations.id AND (
                 appointments.status = 'booked'
                 OR new_ticket.visit_date >= $1::date - $2::integer
               )
             )
           )
       )`,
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
