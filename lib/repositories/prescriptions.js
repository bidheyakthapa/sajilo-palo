/**
 * The medicine of these tickets that nobody has given yet. `isPaid` is false while the doctor
 * keeps it until the patient is back from the lab. Only the last visit to a doctor counts: the
 * doctor sees the kept medicine again then, and saves what the patient needs now.
 */
export async function findMedicinesToGive(db, ticketIds) {
  const { rows } = await db.query(
    `SELECT
       prescriptions.id, medicines.name, unit, how_to_take AS "howToTake", morning, day, night, days,
       tickets.id AS "ticketId", departments.name AS "departmentName",
       patients.birth_year AS "birthYear",
       EXISTS (
         SELECT 1 FROM payments
         WHERE payments.ticket_id = tickets.id AND reason = 'pharmacy'
           AND payments.status <> 'due' AND marked_at >= stops.finished_at
       ) AS "isPaid"
     FROM prescriptions
     JOIN medicines ON medicines.id = prescriptions.medicine_id
     JOIN consultations ON consultations.id = prescriptions.consultation_id
     JOIN stops ON stops.id = consultations.stop_id
     JOIN departments ON departments.id = stops.department_id
     JOIN tickets ON tickets.id = stops.ticket_id
     JOIN patients ON patients.id = tickets.patient_id
     WHERE tickets.id = ANY($1) AND given_at IS NULL AND NOT EXISTS (
       SELECT 1 FROM stops AS later
       JOIN consultations AS newer ON newer.stop_id = later.id
       WHERE later.ticket_id = tickets.id AND later.id > stops.id
     )
     ORDER BY prescriptions.id`,
    [ticketIds],
  );
  return rows;
}

/** Marks medicine as given. Returns false if some of it was given already. */
export async function markGiven(db, ids, time) {
  const { rowCount } = await db.query(
    'UPDATE prescriptions SET given_at = $2 WHERE id = ANY($1) AND given_at IS NULL',
    [ids, new Date(time)],
  );
  return rowCount === ids.length;
}
