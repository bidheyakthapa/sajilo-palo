/**
 * True for the visit that booked an appointment, and not for the one that it follows. That can be
 * an earlier visit with a late report. The query needs `consultations`, `stops`, `tickets` and
 * `appointments`.
 */
export const HAS_BOOKED_IT = `(
  stops.station_id = appointments.station_id AND tickets.patient_id = appointments.patient_id
  AND follow_up_date = (appointments.starts_at AT TIME ZONE 'Asia/Kathmandu')::date
)`;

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
 * The return visit that a patient has with this doctor already, or null. It was booked earlier on
 * the same ticket, or for a report that they still wait for.
 */
export async function findReturnVisit(db, { patientId, ticketId, stationId }) {
  const { rows } = await db.query(
    `SELECT appointments.id, starts_at AS "startsAt" FROM appointments
     JOIN consultations ON consultations.id = appointments.from_consultation_id
     JOIN stops ON stops.id = consultations.stop_id
     JOIN tickets ON tickets.id = stops.ticket_id
     WHERE appointments.patient_id = $1 AND appointments.station_id = $2
       AND appointments.status = 'booked'
       AND (tickets.id = $3 OR tickets.status = 'waiting_report')
     ORDER BY starts_at LIMIT 1`,
    [patientId, stationId, ticketId],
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

/** The visit that an appointment follows, or null. */
export async function findEarlierConsultationId(db, appointmentId) {
  const { rows } = await db.query(
    'SELECT from_consultation_id AS id FROM appointments WHERE id = $1',
    [appointmentId],
  );
  return rows[0]?.id ?? null;
}
