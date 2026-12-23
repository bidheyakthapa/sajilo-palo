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
