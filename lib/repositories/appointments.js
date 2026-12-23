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
 * Takes that back when the check-in is undone, so the next visit is free again.
 * A slow report is one that was attached after the day of the visit, or is still missing.
 */
export async function reopenReportTicket(db, appointmentId) {
  await db.query(
    `UPDATE tickets SET status = 'waiting_report'
     FROM stops, consultations, appointments
     WHERE appointments.id = $1 AND tickets.status = 'done'
       AND consultations.id = appointments.from_consultation_id
       AND stops.id = consultations.stop_id
       AND tickets.id = stops.ticket_id
       AND EXISTS (
         SELECT 1 FROM lab_orders
         WHERE lab_orders.consultation_id = consultations.id
           AND (
             lab_orders.status = 'sampled'
             OR (reported_at AT TIME ZONE 'Asia/Kathmandu')::date > tickets.visit_date
           )
       )`,
    [appointmentId],
  );
}

/** The return visit that was booked earlier on the same ticket with the same doctor, or null. */
export async function findReturnVisit(db, { ticketId, stationId }) {
  const { rows } = await db.query(
    `SELECT appointments.id, starts_at AS "startsAt" FROM appointments
     JOIN consultations ON consultations.id = appointments.from_consultation_id
     JOIN stops ON stops.id = consultations.stop_id
     WHERE stops.ticket_id = $1 AND appointments.station_id = $2 AND appointments.status = 'booked'`,
    [ticketId, stationId],
  );
  return rows[0] ?? null;
}

/**
 * Cancels a return visit because a later visit to the doctor decided again. It now belongs to
 * that later consultation, which is how undo finds it.
 */
export async function replaceReturnVisit(db, id, consultationId) {
  await db.query(
    `UPDATE appointments SET status = 'cancelled', from_consultation_id = $2 WHERE id = $1`,
    [id, consultationId],
  );
}

/** Books a visit that follows an earlier one, with the same doctor. */
export async function insertFollowUp(db, { patientId, stationId, startsAt, fromConsultationId }) {
  await db.query(
    `INSERT INTO appointments (patient_id, station_id, starts_at, kind, from_consultation_id)
     VALUES ($1, $2, $3, 'follow_up', $4)`,
    [patientId, stationId, new Date(startsAt), fromConsultationId],
  );
}

/** The visit that an appointment follows, or null. */
export async function findEarlierConsultationId(db, appointmentId) {
  const { rows } = await db.query(
    'SELECT from_consultation_id AS id FROM appointments WHERE id = $1',
    [appointmentId],
  );
  return rows[0]?.id ?? null;
}
