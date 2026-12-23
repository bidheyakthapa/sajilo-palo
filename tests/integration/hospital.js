import { setTimeout as wait } from 'node:timers/promises';
import { POST as takeNumberRoute } from '@/app/api/check-in/route';
import { dateInNepal, now } from '@/lib/time/clock';
import { findByName, insertRow } from '@/db/seed/rows';
import { addStop, addTicket } from '@/db/seed/tickets';
import { makeScanCookie } from '@/lib/auth/scanCookie';
import { getPool } from '@/lib/db/pool';
import { withTransaction } from '@/lib/db/transaction';
import { callRoute } from '@/tests/integration/callRoute';
import { patientCookie } from '@/tests/integration/signIn';

export async function idOf(table, name) {
  return (await findByName(getPool(), table, name)).id;
}

export async function query(sql, values) {
  return (await getPool().query(sql, values)).rows;
}

/** Empties the lines, so that every test starts with nobody in the hospital. */
export async function sendEveryoneHome() {
  await query(
    `UPDATE stops SET status = 'cancelled' WHERE status IN ('waiting', 'called', 'serving')`,
  );
  await query(`UPDATE tickets SET status = 'cancelled' WHERE status = 'active'`);
}

/** The cookies of a patient who is signed in and has just scanned the code. */
export async function scannedCookie(phone) {
  return `${await patientCookie(phone)}; ${makeScanCookie(now()).split(';')[0]}`;
}

/** Presses the last button of "Take a number" and returns the answer. */
export async function takeNumber(cookie, patient, department) {
  const body = {
    patientId: await idOf('patients', patient),
    departmentId: await idOf('departments', department),
  };
  return callRoute(takeNumberRoute, { cookie, body });
}

/** Puts someone in a line without a check-in, and returns { ticketId, stopId }. */
export function putInLine({
  patient,
  department = 'Medicine',
  at,
  fee = 'paid',
  ticket = {},
  ...stop
}) {
  const time = now();
  return withTransaction(async (db) => {
    const visit = {
      patient,
      department,
      visitDate: dateInNepal(time),
      arrivedAt: time,
      fee,
      ...ticket,
    };
    const { id: ticketId } = await addTicket(db, visit);
    const stopId = await addStop(db, { ticketId, at, joinedAt: time, minutes: 10, ...stop });
    return { ticketId, stopId };
  });
}

/** Where a ticket is now, or was last: the name of the station, the status and the rest. */
export async function readLastStop(ticketId) {
  const [stop] = await query(
    `SELECT stops.*, stations.name AS station, departments.name AS department
     FROM stops
     JOIN departments ON departments.id = stops.department_id
     LEFT JOIN stations ON stations.id = stops.station_id
     WHERE ticket_id = $1 ORDER BY stops.id DESC LIMIT 1`,
    [ticketId],
  );
  return stop;
}

export async function readTicketStatus(ticketId) {
  return (await query('SELECT status FROM tickets WHERE id = $1', [ticketId]))[0].status;
}

/** Books an appointment some minutes after the test day begins. */
export async function book({ patient, doctor, startsAt, kind = 'booking', consultationId = null }) {
  return insertRow(getPool(), 'appointments', {
    patient_id: await idOf('patients', patient),
    station_id: await idOf('stations', doctor),
    starts_at: startsAt,
    kind,
    from_consultation_id: consultationId,
  });
}

/**
 * Waits until a request stands still, because it needs something that the test has not saved
 * yet. If the request gets its `answer` without that, there is nothing to wait for.
 */
export async function waitUntilBlocked(answer) {
  let isAnswered = false;
  answer.finally(() => (isAnswered = true));
  const findBlocked = () =>
    query(`SELECT 1 FROM pg_stat_activity
           WHERE datname = current_database() AND wait_event_type = 'Lock'`);
  while (!isAnswered && (await findBlocked()).length === 0) await wait(20);
}
