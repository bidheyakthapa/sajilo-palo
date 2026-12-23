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
 * Says whether an earlier fee still covers a visit to this clinic. For a follow-up any fee
 * that has not run out will do. Anyone else is covered only by a fee from the same day.
 */
export async function hasPaidFee(db, { patientId, departmentId, today, isFollowUp }) {
  const { rowCount } = await db.query(
    `SELECT 1 FROM payments
     JOIN tickets ON tickets.id = payments.ticket_id
     WHERE tickets.patient_id = $1 AND payments.department_id = $2
       AND payments.status IN ('paid', 'free') AND payments.covers_until >= $3
       AND ($4 OR tickets.visit_date = $3)
     LIMIT 1`,
    [patientId, departmentId, today, isFollowUp],
  );
  return rowCount === 1;
}

/**
 * Lets the newest fee of a patient cover follow-ups in a clinic until a later day. Used when
 * the hospital, and not the patient, is the reason that a visit moves. Never shortens it.
 */
export async function extendCover(db, { patientId, departmentId, until }) {
  await db.query(
    `UPDATE payments SET covers_until = $3
     WHERE covers_until < $3 AND id = (
       SELECT payments.id FROM payments
       JOIN tickets ON tickets.id = payments.ticket_id
       WHERE tickets.patient_id = $1 AND payments.department_id = $2
         AND payments.status IN ('paid', 'free')
       ORDER BY covers_until DESC, payments.id DESC
       LIMIT 1
     )`,
    [patientId, departmentId, until],
  );
}
