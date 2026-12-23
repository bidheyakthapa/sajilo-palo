/*
 * What a doctor wrote, with the tests and medicines. `tests` and `medicines` are lists.
 * PRIVATE_NOTES is only for staff. No query for a patient may use it.
 */
const PRIVATE_NOTES = `, consultations.private_notes AS "privateNotes"`;

const selectVisits = (extraColumns = '') => `
  SELECT
    consultations.id,
    consultations.patient_summary AS "patientSummary",
    stops.id AS "stopId",
    stops.ticket_id AS "ticketId",
    stops.department_id AS "departmentId",
    stops.finished_at AS "finishedAt",
    departments.name AS "departmentName",
    stations.name AS "doctorName",
    (
      SELECT coalesce(json_agg(json_build_object(
        'id', lab_orders.id, 'name', tests.name, 'usualDays', tests.usual_days, 'status', lab_orders.status,
        'expectedOn', expected_on, 'result', result, 'hasFile', file IS NOT NULL
      ) ORDER BY lab_orders.id), '[]')
      FROM lab_orders JOIN tests ON tests.id = lab_orders.test_id
      WHERE consultation_id = consultations.id
    ) AS tests,
    (
      SELECT coalesce(json_agg(json_build_object(
        'medicineId', medicines.id, 'name', medicines.name, 'morning', morning, 'day', day,
        'night', night, 'days', days, 'isGiven', given_at IS NOT NULL
      ) ORDER BY prescriptions.id), '[]')
      FROM prescriptions JOIN medicines ON medicines.id = prescriptions.medicine_id
      WHERE consultation_id = consultations.id
    ) AS medicines
    ${extraColumns}
  FROM consultations
  JOIN stops ON stops.id = consultations.stop_id
  JOIN tickets ON tickets.id = stops.ticket_id
  JOIN stations ON stations.id = stops.station_id
  JOIN departments ON departments.id = stops.department_id`;

/** Everything that doctors wrote about a patient, newest first. Only for a doctor. */
export async function findHistory(db, patientId) {
  const { rows } = await db.query(
    `${selectVisits(PRIVATE_NOTES)} WHERE tickets.patient_id = $1 ORDER BY consultations.id DESC`,
    [patientId],
  );
  return rows;
}

/** The visits to a doctor on one ticket, newest first, without the private notes. */
export async function findVisitsOfTicket(db, ticketId) {
  const { rows } = await db.query(
    `${selectVisits()} WHERE stops.ticket_id = $1 ORDER BY consultations.id DESC`,
    [ticketId],
  );
  return rows;
}

/** One visit to a doctor, without the private notes. */
export async function findVisit(db, id) {
  const { rows } = await db.query(`${selectVisits()} WHERE consultations.id = $1`, [id]);
  return rows[0];
}

/** Saves what the doctor wrote and returns its id. */
export async function insertConsultation(
  db,
  { stopId, privateNotes, patientSummary, followUpDate },
) {
  const { rows } = await db.query(
    `INSERT INTO consultations (stop_id, private_notes, patient_summary, follow_up_date)
     VALUES ($1, $2, $3, $4) RETURNING id`,
    [stopId, privateNotes, patientSummary, followUpDate],
  );
  return rows[0].id;
}

export async function insertLabOrders(db, consultationId, testIds) {
  await db.query(
    `INSERT INTO lab_orders (consultation_id, test_id)
     SELECT $1, id FROM unnest($2::integer[]) AS id`,
    [consultationId, testIds],
  );
}

export async function insertPrescription(db, consultationId, medicine) {
  const { medicineId, morning, day, night, days } = medicine;
  await db.query(
    `INSERT INTO prescriptions (consultation_id, medicine_id, morning, day, night, days)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [consultationId, medicineId, morning, day, night, days],
  );
}

/** For a ticket whose patient has chosen another day than the doctor. */
export async function forgetFollowUpDates(db, ticketId) {
  await db.query(
    `UPDATE consultations SET follow_up_date = NULL FROM stops
     WHERE stops.id = consultations.stop_id AND stops.ticket_id = $1`,
    [ticketId],
  );
}

/** Takes back everything that was saved with one visit, for undo. */
export async function deleteConsultation(db, stopId) {
  const { rows } = await db.query('SELECT id FROM consultations WHERE stop_id = $1', [stopId]);
  const values = [rows[0].id];
  await db.query('DELETE FROM lab_orders WHERE consultation_id = $1', values);
  await db.query('DELETE FROM prescriptions WHERE consultation_id = $1', values);
  await db.query('DELETE FROM appointments WHERE from_consultation_id = $1', values);
  await db.query('DELETE FROM consultations WHERE id = $1', values);
}
