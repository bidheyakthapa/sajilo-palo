import { NEEDS_RETURN_VISIT } from '@/lib/repositories/reportProgress';

/*
 * A patient who went home with a test comes back on a new ticket. The appointment of the new
 * ticket points to the old visit. Below, `tickets` is the old one.
 */

/** The patient has checked in again, all reports are here, and the doctor has not begun yet. */
export const HAS_COME_FOR_REPORT = `(
  EXISTS (
    SELECT 1 FROM stops
    JOIN consultations ON consultations.stop_id = stops.id
    JOIN appointments ON appointments.from_consultation_id = consultations.id
    JOIN tickets AS new_ticket ON new_ticket.appointment_id = appointments.id
    WHERE stops.ticket_id = tickets.id AND new_ticket.status = 'active' AND NOT EXISTS (
      SELECT 1 FROM stops AS begun
      WHERE begun.ticket_id = new_ticket.id AND begun.started_at IS NOT NULL
    )
  )
  AND NOT EXISTS (
    SELECT 1 FROM stops
    JOIN consultations ON consultations.stop_id = stops.id
    JOIN lab_orders ON lab_orders.consultation_id = consultations.id
    WHERE stops.ticket_id = tickets.id AND lab_orders.status = 'sampled'
  )
)`;

/**
 * Sets an old ticket to what is true now: it waits while the patient needs a return visit and
 * is not here for it, and is done otherwise. Call it after anything that happens to the return
 * visit or to a report. A visit that is still going on, or was missed, is left alone.
 */
export async function settleReportTicket(db, ticketId) {
  await db.query(
    `UPDATE tickets SET status = CASE
       WHEN ${NEEDS_RETURN_VISIT} AND NOT ${HAS_COME_FOR_REPORT} THEN 'waiting_report'
       ELSE 'done' END
     WHERE id = $1 AND status IN ('waiting_report', 'done')`,
    [ticketId],
  );
}

/** The ticket of the visit that an appointment follows, as { id, status }, or null. */
export async function findEarlierTicket(db, appointmentId) {
  const { rows } = await db.query(
    `SELECT tickets.id, tickets.status FROM appointments
     JOIN consultations ON consultations.id = appointments.from_consultation_id
     JOIN stops ON stops.id = consultations.stop_id
     JOIN tickets ON tickets.id = stops.ticket_id
     WHERE appointments.id = $1`,
    [appointmentId],
  );
  return rows[0] ?? null;
}

/**
 * The patient's place in the line of the doctor who must see the report: on the old ticket, or
 * on the new one of their return visit. Null when they are in neither.
 */
export async function findStopForReport(db, { ticketId, consultationId, departmentId }) {
  const { rows } = await db.query(
    `SELECT stops.id, stops.status, stops.ticket_id AS "ticketId" FROM stops
     JOIN tickets ON tickets.id = stops.ticket_id
     LEFT JOIN appointments ON appointments.id = tickets.appointment_id
     WHERE stops.department_id = $3 AND stops.status IN ('waiting', 'called', 'serving')
       AND (tickets.id = $1 OR appointments.from_consultation_id = $2)`,
    [ticketId, consultationId, departmentId],
  );
  return rows[0] ?? null;
}

/**
 * True when the patient has a time for this visit that they chose themselves, because their
 * doctor had left. A time that the doctor chose is in `follow_up_date`.
 */
export async function hasChosenOtherDay(db, consultationId) {
  const { rowCount } = await db.query(
    `SELECT 1 FROM appointments
     JOIN consultations ON consultations.id = from_consultation_id
     WHERE consultations.id = $1 AND appointments.status = 'booked' AND follow_up_date IS NULL`,
    [consultationId],
  );
  return rowCount > 0;
}

/**
 * The visit whose report a patient still waits for in a clinic, or null. A new return visit must
 * follow that one. Then it is free, also when the patient came for a check-up in between.
 */
export async function findVisitWithLateReport(db, { patientId, departmentId }) {
  const { rows } = await db.query(
    `SELECT consultations.id FROM consultations
     JOIN stops ON stops.id = consultations.stop_id
     JOIN tickets ON tickets.id = stops.ticket_id
     WHERE tickets.patient_id = $1 AND stops.department_id = $2
       AND tickets.status = 'waiting_report'
       AND EXISTS (SELECT 1 FROM lab_orders WHERE consultation_id = consultations.id)
     ORDER BY consultations.id LIMIT 1`,
    [patientId, departmentId],
  );
  return rows[0]?.id ?? null;
}
