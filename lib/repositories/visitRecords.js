import { HAS_BOOKED_IT } from '@/lib/repositories/appointments';

/*
 * What a patient may read about one visit. The private notes are not in any of these queries,
 * so they can never reach a phone.
 */

/**
 * The advice from each time a doctor saw this ticket, the newest first. What was saved after
 * `savedBefore` is left out, because the doctor can still take it back.
 */
export async function findAdvice(db, ticketId, savedBefore) {
  const { rows } = await db.query(
    `SELECT consultations.id, patient_summary AS summary, stations.name AS "doctorName"
     FROM stops
     JOIN consultations ON consultations.stop_id = stops.id
     JOIN stations ON stations.id = stops.station_id
     WHERE stops.ticket_id = $1 AND stops.status = 'done' AND stops.finished_at <= $2
     ORDER BY stops.id DESC`,
    [ticketId, savedBefore],
  );
  return rows;
}

/**
 * The medicine from the last time a doctor saw the patient, and what they got before that.
 * `consultationIds` has the newest first. Medicine that was kept for later and then not given
 * is left out, because the doctor decided about it again.
 */
export async function findMedicines(db, consultationIds) {
  const { rows } = await db.query(
    `SELECT prescriptions.id, medicines.name, unit, how_to_take AS "howToTake",
       morning, day, night, days,
       given_at IS NOT NULL AS "isGiven"
     FROM prescriptions
     JOIN medicines ON medicines.id = prescriptions.medicine_id
     WHERE consultation_id = ANY($1) AND (consultation_id = $2 OR given_at IS NOT NULL)
     ORDER BY prescriptions.id`,
    [consultationIds, consultationIds[0] ?? null],
  );
  return rows;
}

export async function findReports(db, consultationIds) {
  const { rows } = await db.query(
    `SELECT lab_orders.id, tests.name AS "testName", status,
       expected_on AS "expectedOn", result, file IS NOT NULL AS "hasFile"
     FROM lab_orders
     JOIN tests ON tests.id = lab_orders.test_id
     WHERE consultation_id = ANY($1)
     ORDER BY expected_on, lab_orders.id`,
    [consultationIds],
  );
  return rows;
}

/**
 * The next appointment that a doctor or patient made after one of these visits, or null. When a
 * report is late, a check-up books a time that follows the first visit. Both visits show it.
 */
export async function findNextVisit(db, consultationIds, time) {
  const { rows } = await db.query(
    `SELECT starts_at AS "startsAt", stations.name AS "doctorName",
       NOT EXISTS (
         SELECT 1 FROM consultations
         JOIN stops ON stops.id = consultations.stop_id
         WHERE consultations.id = ANY($1) AND stops.station_id = stations.id
       ) AS "isOtherDoctor"
     FROM appointments
     JOIN stations ON stations.id = appointments.station_id
     WHERE appointments.status = 'booked' AND starts_at > $2 AND (
       from_consultation_id = ANY($1) OR EXISTS (
         SELECT 1 FROM consultations
         JOIN stops ON stops.id = consultations.stop_id
         JOIN tickets ON tickets.id = stops.ticket_id
         WHERE consultations.id = ANY($1) AND ${HAS_BOOKED_IT}
       )
     )
     ORDER BY starts_at
     LIMIT 1`,
    [consultationIds, time],
  );
  return rows[0] ?? null;
}
