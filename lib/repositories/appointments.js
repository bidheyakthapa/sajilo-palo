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
 * Closes the old ticket that was kept open for a slow report, because the patient has now
 * come back for it. Returns whether there was one. If so, this visit is free.
 */
export async function closeReportTicket(db, appointmentId) {
  const { rowCount } = await db.query(
    `UPDATE tickets SET status = 'done'
     FROM stops, consultations, appointments
     WHERE appointments.id = $1 AND tickets.status = 'waiting_report'
       AND consultations.id = appointments.from_consultation_id
       AND stops.id = consultations.stop_id
       AND tickets.id = stops.ticket_id`,
    [appointmentId],
  );
  return rowCount === 1;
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
