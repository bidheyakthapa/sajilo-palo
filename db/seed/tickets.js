import { insertStop } from '@/lib/repositories/stops';
import { addDays, minutesBefore } from '@/db/seed/dates';
import { findByName, insertRow } from '@/db/seed/rows';

const FREE_FOLLOW_UP_DAYS = 7;

/**
 * Checks a patient in and returns their ticket. The fee counts as paid
 * unless `feeStatus` says otherwise. Without a `number`, they get the next one.
 */
export async function addTicket(db, ticket) {
  const { patient, department, arrivedAt, number, visitDate, feeStatus = 'paid', ...rest } = ticket;
  const { id: patientId } = await findByName(db, 'patients', patient);
  const clinic = await findByName(db, 'departments', department);
  const ticketNumber = number ?? (await findNextNumber(db, clinic.id, visitDate));

  const row = await insertRow(db, 'tickets', {
    patient_id: patientId,
    department_id: clinic.id,
    visit_date: visitDate,
    number: ticketNumber,
    code: `${clinic.code}${ticketNumber}`,
    kind: 'walk_in',
    checked_in_at: arrivedAt,
    fee_status: feeStatus,
    covers_until: feeStatus === 'paid' ? addDays(visitDate, FREE_FOLLOW_UP_DAYS) : null,
    ...rest,
  });
  if (feeStatus !== 'free') {
    await addPayment(db, {
      ticketId: row.id,
      reason: 'ticket',
      status: feeStatus,
      clinic,
      at: arrivedAt,
    });
  }
  return row;
}

/** Only a ticket fee needs the `clinic`. Tests and medicine have no price here. */
export async function addPayment(db, { ticketId, reason, status, clinic, at }) {
  const isPaid = status === 'paid';
  const clerk = await findByName(db, 'staff', 'Prakash Bhandari');
  await insertRow(db, 'payments', {
    ticket_id: ticketId,
    reason,
    status,
    department_id: clinic?.id,
    amount: clinic?.ticket_fee,
    marked_by: isPaid ? clerk.id : null,
    marked_at: isPaid ? at : null,
  });
}

/**
 * Puts a ticket in the line at a station.
 * Someone who has an appointment is sorted by it. Everyone else is sorted by `joinedAt`.
 */
export async function addStop(db, { ticketId, at, joinedAt, minutes, dueAt = null, ...rest }) {
  const station = await findByName(db, 'stations', at);
  return insertStop(db, {
    ticketId,
    departmentId: station.department_id,
    stationId: station.id,
    joinedAt,
    sortTime: dueAt ?? joinedAt,
    dueAt,
    hasHeadStart: false,
    canMove: dueAt === null,
    predictedMinutes: minutes,
    ...rest,
  });
}

/** Marks a patient as called. With `startedAt`, they are already being seen. */
export async function callStop(db, stopId, { calledAt, startedAt = null }) {
  await db.query('UPDATE stops SET status = $2, called_at = $3, started_at = $4 WHERE id = $1', [
    stopId,
    startedAt ? 'serving' : 'called',
    calledAt,
    startedAt,
  ]);
}

/** Adds a visit to a doctor that has already ended, and returns the consultation. */
export async function addFinishedVisit(db, { ticketId, doctor, endedAt, minutes, summary }) {
  const startedAt = minutesBefore(endedAt, minutes);
  const stopId = await addStop(db, { ticketId, at: doctor, joinedAt: startedAt, minutes });
  await db.query(
    `UPDATE stops SET status = 'done', called_at = $2, started_at = $2, finished_at = $3
     WHERE id = $1`,
    [stopId, startedAt, endedAt],
  );
  return insertRow(db, 'consultations', { stop_id: stopId, patient_summary: summary });
}

async function findNextNumber(db, departmentId, visitDate) {
  const { rows } = await db.query(
    `SELECT coalesce(max(number), 0) + 1 AS number FROM tickets
     WHERE department_id = $1 AND visit_date = $2`,
    [departmentId, visitDate],
  );
  return rows[0].number;
}
