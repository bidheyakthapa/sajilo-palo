/** The next free number in a department on one day. Lock the department first. */
export async function findNextNumber(db, departmentId, visitDate) {
  const { rows } = await db.query(
    `SELECT coalesce(max(number), 0) + 1 AS number FROM tickets
     WHERE department_id = $1 AND visit_date = $2`,
    [departmentId, visitDate],
  );
  return rows[0].number;
}

/** Gives a patient the next number in a clinic and returns the ticket's id. */
export async function insertTicket(db, ticket) {
  const { patientId, clinic, visitDate, kind, appointmentId, time } = ticket;
  const number = await findNextNumber(db, clinic.id, visitDate);
  const { rows } = await db.query(
    `INSERT INTO tickets (patient_id, department_id, visit_date, number, code, kind,
       appointment_id, checked_in_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING id`,
    [
      patientId,
      clinic.id,
      visitDate,
      number,
      `${clinic.code}${number}`,
      kind,
      appointmentId,
      new Date(time),
    ],
  );
  return rows[0].id;
}

/** One ticket with its patient, clinic and appointment, or null. */
export async function findTicket(db, id) {
  const { rows } = await db.query(
    `SELECT
       tickets.id, tickets.code, tickets.kind, tickets.status,
       tickets.visit_date AS "visitDate",
       tickets.checked_in_at AS "checkedInAt",
       tickets.department_id AS "departmentId",
       departments.name AS "departmentName",
       tickets.patient_id AS "patientId",
       patients.name AS "patientName",
       patients.account_id AS "accountId",
       tickets.appointment_id AS "appointmentId",
       appointments.starts_at AS "appointmentAt",
       appointments.station_id AS "appointmentStationId"
     FROM tickets
     JOIN departments ON departments.id = tickets.department_id
     JOIN patients ON patients.id = tickets.patient_id
     LEFT JOIN appointments ON appointments.id = tickets.appointment_id
     WHERE tickets.id = $1`,
    [id],
  );
  return rows[0] ?? null;
}

/**
 * The ids of the visits that are going on now for everyone in one account. A visit that ended at
 * `savedSince` or later counts too, because the doctor can still take that back.
 */
export async function findActiveTicketIds(db, accountId, savedSince) {
  const { rows } = await db.query(
    `SELECT tickets.id FROM tickets
     JOIN patients ON patients.id = tickets.patient_id
     WHERE patients.account_id = $1 AND (
       tickets.status = 'active' OR (tickets.status = 'done' AND EXISTS (
         SELECT 1 FROM stops JOIN consultations ON consultations.stop_id = stops.id
         WHERE stops.ticket_id = tickets.id AND finished_at >= $2
       ))
     )
     ORDER BY tickets.id`,
    [accountId, savedSince],
  );
  return rows.map(({ id }) => id);
}

/**
 * The number that this patient already has for a department, or null. A patient who was
 * sent there by another doctor has the number of the first department.
 */
export async function findActiveCode(db, patientId, departmentId) {
  const { rows } = await db.query(
    `SELECT code FROM tickets
     WHERE patient_id = $1 AND status = 'active' AND (
       department_id = $2
       OR EXISTS (SELECT 1 FROM stops WHERE ticket_id = tickets.id AND department_id = $2)
       OR EXISTS (SELECT 1 FROM payments WHERE ticket_id = tickets.id AND department_id = $2)
     )
     LIMIT 1`,
    [patientId, departmentId],
  );
  return rows[0]?.code ?? null;
}

/** Changes a ticket's status. Returns false if it was no longer `from`. */
export async function changeTicketStatus(db, id, { from, to }) {
  const { rowCount } = await db.query(
    'UPDATE tickets SET status = $3 WHERE id = $1 AND status = $2',
    [id, from, to],
  );
  return rowCount === 1;
}

/** Says whether a doctor has finished a visit on this ticket. */
export async function hasSeenDoctor(db, id) {
  const { rowCount } = await db.query(
    `SELECT 1 FROM consultations
     JOIN stops ON stops.id = consultations.stop_id
     WHERE stops.ticket_id = $1 LIMIT 1`,
    [id],
  );
  return rowCount === 1;
}

/**
 * Opens the ticket of a patient who missed their turn. Their place now counts from this moment,
 * also at the doctor after paying. Returns false if the ticket was not missed.
 */
export async function reopenMissedTicket(db, id, time) {
  const { rowCount } = await db.query(
    `UPDATE tickets SET status = 'active', checked_in_at = $2 WHERE id = $1 AND status = 'missed'`,
    [id, new Date(time)],
  );
  return rowCount === 1;
}

/** Says whether a patient missed their turn on this ticket and was put back. */
export async function wasPutBack(db, id) {
  const { rowCount } = await db.query(
    `SELECT 1 FROM stops WHERE ticket_id = $1 AND status = 'missed' LIMIT 1`,
    [id],
  );
  return rowCount === 1;
}

/** Says whether the lab has a sample of this visit and no report yet. */
export async function isReportComing(db, id) {
  const { rowCount } = await db.query(
    `SELECT 1 FROM lab_orders
     JOIN consultations ON consultations.id = lab_orders.consultation_id
     JOIN stops ON stops.id = consultations.stop_id
     WHERE stops.ticket_id = $1 AND lab_orders.status = 'sampled' LIMIT 1`,
    [id],
  );
  return rowCount === 1;
}
