import { seenByDoctorSince } from '@/lib/repositories/reportProgress';
import { HAS_COME_FOR_REPORT } from '@/lib/repositories/returnVisits';

/*
 * A lab order goes from 'ordered' to 'sampled' to 'reported'. Every change names the status
 * that it expects, and returns false when the order had already changed.
 */

// A doctor has seen the patient with this very report. Another one may still be missing.
const IS_SEEN = seenByDoctorSince('lab_orders.reported_at');

const ORDER_WITH_PATIENT = `
  SELECT
    lab_orders.id, lab_orders.status, lab_orders.file,
    lab_orders.expected_on AS "expectedOn",
    tests.name AS "testName", tests.usual_days AS "usualDays",
    tickets.id AS "ticketId", tickets.code, tickets.visit_date AS "visitDate",
    patients.id AS "patientId", patients.name AS "patientName",
    patients.birth_year AS "birthYear", patients.account_id AS "accountId",
    stations.name AS "doctorName",
    ${IS_SEEN} AS "isSeen"
  FROM lab_orders
  JOIN tests ON tests.id = lab_orders.test_id
  JOIN consultations ON consultations.id = lab_orders.consultation_id
  JOIN stops ON stops.id = consultations.stop_id
  JOIN stations ON stations.id = stops.station_id
  JOIN tickets ON tickets.id = stops.ticket_id
  JOIN patients ON patients.id = tickets.patient_id`;

/** One order with its test, visit and patient, or null. */
export async function findLabOrder(db, id) {
  const { rows } = await db.query(`${ORDER_WITH_PATIENT} WHERE lab_orders.id = $1`, [id]);
  return rows[0] ?? null;
}

/** The tests of these tickets that still need a sample. */
export async function findTestsToSample(db, ticketIds) {
  const { rows } = await db.query(
    `${ORDER_WITH_PATIENT}
     WHERE tickets.id = ANY($1) AND lab_orders.status = 'ordered' ORDER BY lab_orders.id`,
    [ticketIds],
  );
  return rows;
}

/** Every report that the lab still has to send, the oldest date first. */
export async function findReportsToSend(db) {
  const { rows } = await db.query(
    `${ORDER_WITH_PATIENT} WHERE lab_orders.status = 'sampled' ORDER BY expected_on, lab_orders.id`,
  );
  return rows;
}

/** The reports that are attached but that no doctor has seen with the patient, newest first. */
export async function findUnseenReports(db) {
  const { rows } = await db.query(
    `${ORDER_WITH_PATIENT}
     WHERE lab_orders.status = 'reported' AND NOT ${IS_SEEN}
       AND (tickets.status IN ('active', 'waiting_report', 'missed') OR ${HAS_COME_FOR_REPORT})
     ORDER BY reported_at DESC, lab_orders.id DESC`,
  );
  return rows;
}

/** The lab has the sample, and says when the report should be ready. */
export function markSampled(db, id, expectedOn) {
  return changeOne(
    db,
    `UPDATE lab_orders SET status = 'sampled', expected_on = $2
     WHERE id = $1 AND status = 'ordered'`,
    [id, expectedOn],
  );
}

/** The report will be ready on another day than the lab said first. */
export function changeExpectedDay(db, id, expectedOn) {
  return changeOne(
    db,
    `UPDATE lab_orders SET expected_on = $2 WHERE id = $1 AND status = 'sampled'`,
    [id, expectedOn],
  );
}

/** Saves a report. It has a typed `result`, the name of a saved `file`, or both. */
export function saveReport(db, id, { result, file, time }) {
  return changeOne(
    db,
    `UPDATE lab_orders SET status = 'reported', result = $2, file = $3, reported_at = $4
     WHERE id = $1 AND status = 'sampled'`,
    [id, result, file, new Date(time)],
  );
}

/** Removes a report that belongs to someone else. The lab must send the right one. */
export function clearReport(db, id) {
  return changeOne(
    db,
    `UPDATE lab_orders SET status = 'sampled', result = NULL, file = NULL, reported_at = NULL
     WHERE id = $1 AND status = 'reported'`,
    [id],
  );
}

async function changeOne(db, sql, values) {
  const { rowCount } = await db.query(sql, values);
  return rowCount === 1;
}
