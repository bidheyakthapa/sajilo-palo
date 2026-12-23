/**
 * True when a patient was put back after two missed calls, and has no new reason for a head start
 * since then. A new reason is that a doctor has seen them and sent them on, or that a report has
 * come. "Put back" saves its moment as the check-in time, so the two can be compared.
 * It is for use inside another query that has `tickets`.
 */
export const STARTS_AGAIN = `(
  EXISTS (
    SELECT 1 FROM stops AS missed
    WHERE missed.ticket_id = tickets.id AND missed.status = 'missed'
  )
  AND NOT EXISTS (
    SELECT 1 FROM stops AS visit
    JOIN consultations ON consultations.stop_id = visit.id
    LEFT JOIN lab_orders ON lab_orders.consultation_id = consultations.id
    WHERE visit.ticket_id = tickets.id
      AND greatest(visit.finished_at, lab_orders.reported_at) > tickets.checked_in_at
  )
)`;

/** When a patient was put back, or null if their place does not count from that moment. */
export async function findPutBackTime(db, ticketId) {
  const { rows } = await db.query(
    `SELECT checked_in_at AS "putBackAt" FROM tickets WHERE id = $1 AND ${STARTS_AGAIN}`,
    [ticketId],
  );
  return rows[0]?.putBackAt.getTime() ?? null;
}
