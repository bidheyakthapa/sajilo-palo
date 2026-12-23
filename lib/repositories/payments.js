/** Asks a patient to pay the fee of a clinic. */
export async function insertTicketFee(db, { ticketId, clinic }) {
  await db.query(
    `INSERT INTO payments (ticket_id, reason, department_id, amount) VALUES ($1, 'ticket', $2, $3)`,
    [ticketId, clinic.id, clinic.ticketFee],
  );
}

/** Asks a patient to pay for tests ('lab') or medicine ('pharmacy'). These have no price. */
export async function insertPayment(db, { ticketId, reason }) {
  await db.query('INSERT INTO payments (ticket_id, reason) VALUES ($1, $2)', [ticketId, reason]);
}

/** Forgets what a ticket has to pay, for undo. Nobody has paid any of it. */
export async function deleteDuePayments(db, ticketId) {
  await db.query(`DELETE FROM payments WHERE ticket_id = $1 AND status = 'due'`, [ticketId]);
}

/**
 * Everything that these tickets still have to pay for, oldest first.
 * `departmentId` and `departmentName` are the clinic of a ticket fee. Others have none.
 */
export async function findDuePayments(db, ticketIds) {
  const { rows } = await db.query(
    `SELECT payments.id, payments.ticket_id AS "ticketId", reason, amount,
       department_id AS "departmentId", departments.name AS "departmentName"
     FROM payments
     LEFT JOIN departments ON departments.id = payments.department_id
     WHERE ticket_id = ANY($1) AND status = 'due'
     ORDER BY payments.id`,
    [ticketIds],
  );
  return rows;
}

/**
 * Marks payments as 'paid' or 'free'. A ticket fee then covers follow-ups for some days.
 * Returns false if one of them was not due any more.
 */
export async function markPayments(db, ids, { status, staffId, time, today, freeDays }) {
  const { rowCount } = await db.query(
    `UPDATE payments SET status = $2, marked_by = $3, marked_at = $4,
       covers_until = CASE WHEN reason = 'ticket' THEN $5::date + $6::integer END
     WHERE id = ANY($1) AND status = 'due'`,
    [ids, status, staffId, new Date(time), today, freeDays],
  );
  return rowCount === ids.length;
}

/**
 * SQL for the fees that a patient has paid in a department, the newest first, as ticketCover.js
 * describes them. Both arguments are SQL, and never something that a person typed.
 * A doctor has seen the patient when they pressed Start, on this ticket or on any other one. A fee
 * waits for its other visit while that is booked, or while the patient is here for it.
 */
export const feesOf = (patientId, departmentId) => `(
  SELECT coalesce(json_agg(json_build_object(
    'id', payments.id,
    'ticketId', payments.ticket_id,
    'coversUntil', covers_until,
    'seenOn', (
      SELECT min((started_at AT TIME ZONE 'Asia/Kathmandu')::date) FROM stops
      JOIN tickets AS seen_ticket ON seen_ticket.id = stops.ticket_id
      WHERE seen_ticket.patient_id = ${patientId} AND stops.department_id = ${departmentId}
        AND started_at >= marked_at
    ),
    'isKept', EXISTS (
      SELECT 1 FROM appointments AS other_visit
      LEFT JOIN tickets AS its_ticket ON its_ticket.appointment_id = other_visit.id
      WHERE other_visit.id = kept_for_id
        AND (other_visit.status = 'booked'
          OR (other_visit.status = 'arrived' AND its_ticket.status = 'active'))
    )
  ) ORDER BY covers_until DESC, payments.id DESC), '[]')
  FROM payments
  JOIN tickets ON tickets.id = payments.ticket_id
  WHERE tickets.patient_id = ${patientId} AND payments.department_id = ${departmentId}
    AND payments.status IN ('paid', 'free')
)`;

export async function findFees(db, { patientId, departmentId }) {
  const { rows } = await db.query(`SELECT ${feesOf('$1::integer', '$2::integer')} AS fees`, [
    patientId,
    departmentId,
  ]);
  return rows[0].fees;
}

/** From now on, this fee pays only for one visit, until that has taken place or is cancelled. */
export async function keepFeeFor(db, { feeId, appointmentId }) {
  await db.query('UPDATE payments SET kept_for_id = $2 WHERE id = $1', [feeId, appointmentId]);
}

/** The visit that a fee waited for gets another day once more. */
export async function moveKeptFee(db, { fromId, toId }) {
  await db.query('UPDATE payments SET kept_for_id = $2 WHERE kept_for_id = $1', [fromId, toId]);
}
