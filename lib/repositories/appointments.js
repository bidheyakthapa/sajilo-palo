import { NEEDS_RETURN_VISIT } from '@/lib/repositories/reportProgress';

/** The appointment that a patient has in a department today and has not come for yet, or null. */
export async function findTodaysAppointment(db, { patientId, departmentId, today }) {
  const { rows } = await db.query(
    `SELECT appointments.id, kind, starts_at AS "startsAt", station_id AS "stationId",
       stations.name AS "stationName"
     FROM appointments
     JOIN stations ON stations.id = appointments.station_id
     WHERE patient_id = $1 AND stations.department_id = $2 AND appointments.status = 'booked'
       AND (starts_at AT TIME ZONE 'Asia/Kathmandu')::date = $3
     ORDER BY starts_at
     LIMIT 1`,
    [patientId, departmentId, today],
  );
  return rows[0] ?? null;
}

/** Changes an appointment's status. Returns false if it was no longer `from`. */
export async function changeAppointmentStatus(db, id, { from, to }) {
  const { rowCount } = await db.query(
    'UPDATE appointments SET status = $3 WHERE id = $1 AND status = $2',
    [id, from, to],
  );
  return rowCount === 1;
}

/**
 * Says whether an appointment follows a visit that still waits for a report, or for the patient
 * to come back for it. If so, it is free.
 */
export async function followsReportTicket(db, appointmentId) {
  const { rowCount } = await db.query(
    `SELECT 1 FROM appointments
     JOIN consultations ON consultations.id = appointments.from_consultation_id
     JOIN stops ON stops.id = consultations.stop_id
     JOIN tickets ON tickets.id = stops.ticket_id
     WHERE appointments.id = $1 AND tickets.status = 'waiting_report'`,
    [appointmentId],
  );
  return rowCount === 1;
}

/**
 * Closes that old ticket, because the patient has now come back for the report. While a report
 * is still missing it stays open, so that the visit after that one is free too.
 */
export async function closeReportTicket(db, appointmentId) {
  await db.query(
    `UPDATE tickets SET status = 'done'
     FROM stops, consultations, appointments
     WHERE appointments.id = $1 AND tickets.status = 'waiting_report'
       AND consultations.id = appointments.from_consultation_id
       AND stops.id = consultations.stop_id
       AND tickets.id = stops.ticket_id
       AND NOT EXISTS (
         SELECT 1 FROM lab_orders
         WHERE consultation_id = consultations.id AND lab_orders.status = 'sampled'
       )`,
    [appointmentId],
  );
}

/**
 * The appointment of a patient who has checked in to follow this ticket and has not seen the
 * doctor yet, or null.
 */
export async function findReturnInProgress(db, ticketId) {
  const { rows } = await db.query(
    `SELECT appointments.id FROM stops
     JOIN consultations ON consultations.stop_id = stops.id
     JOIN appointments ON appointments.from_consultation_id = consultations.id
     JOIN tickets AS new_ticket ON new_ticket.appointment_id = appointments.id
     WHERE stops.ticket_id = $1 AND new_ticket.status = 'active' AND NOT EXISTS (
       SELECT 1 FROM stops AS seen
       WHERE seen.ticket_id = new_ticket.id AND seen.status = 'done'
     )`,
    [ticketId],
  );
  return rows[0]?.id ?? null;
}

/**
 * Takes that back when the check-in is undone, or when no doctor saw the patient on the return
 * visit, so the next one is free again. It is only for a ticket with a report that no doctor has
 * seen on that same ticket.
 */
export async function reopenReportTicket(db, appointmentId) {
  await db.query(
    `UPDATE tickets SET status = 'waiting_report'
     FROM stops AS visit, consultations, appointments
     WHERE appointments.id = $1 AND tickets.status = 'done'
       AND consultations.id = appointments.from_consultation_id
       AND visit.id = consultations.stop_id
       AND tickets.id = visit.ticket_id
       AND ${NEEDS_RETURN_VISIT}`,
    [appointmentId],
  );
}
