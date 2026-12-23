import { STARTS_AGAIN } from '@/lib/repositories/putBack';

/*
 * `isFirst` is true at the first place of a visit.
 * `isLabReturn` is true for someone who has seen a doctor here before, and came back with a report.
 * `isTransfer` is true for someone who was sent by a doctor of another department.
 * Both have a head start even without a card, unless `startsAgain`: they were put
 * back after that.
 */
const STOP_WITH_PATIENT = `
  SELECT
    stops.id, stops.status, stops.misses,
    stops.ticket_id AS "ticketId",
    stops.department_id AS "departmentId",
    stops.station_id AS "stationId",
    stops.joined_at AS "joinedAt",
    stops.sort_time AS "sortTime",
    stops.due_at AS "dueAt",
    stops.has_head_start AS "hasHeadStart",
    stops.can_move AS "canMove",
    stops.predicted_minutes AS "predictedMinutes",
    stops.called_at AS "calledAt",
    stops.started_at AS "startedAt",
    stops.finished_at AS "finishedAt",
    stops.previous_station_id AS "previousStationId",
    tickets.code,
    tickets.patient_id AS "patientId",
    patients.name AS "patientName",
    NOT EXISTS (
      SELECT 1 FROM stops AS earlier
      WHERE earlier.ticket_id = stops.ticket_id AND earlier.id < stops.id
    ) AS "isFirst",
    departments.kind = 'clinic' AND EXISTS (
      SELECT 1 FROM stops AS earlier
      WHERE earlier.ticket_id = stops.ticket_id AND earlier.status = 'done'
        AND earlier.department_id = stops.department_id
    ) AS "isLabReturn",
    departments.kind = 'clinic' AND tickets.department_id <> stops.department_id AS "isTransfer",
    ${STARTS_AGAIN} AS "startsAgain"
  FROM stops
  JOIN tickets ON tickets.id = stops.ticket_id
  JOIN patients ON patients.id = tickets.patient_id
  JOIN departments ON departments.id = stops.department_id`;

const IS_OPEN = `stops.status IN ('waiting', 'called', 'serving')`;

export async function findStopById(db, id) {
  const { rows } = await db.query(`${STOP_WITH_PATIENT} WHERE stops.id = $1`, [id]);
  return rows[0] ?? null;
}

/** The patient who is called to a station or being seen there, or null. */
export async function findCurrentStop(db, stationId) {
  const { rows } = await db.query(
    `${STOP_WITH_PATIENT} WHERE stops.station_id = $1 AND stops.status IN ('called', 'serving')`,
    [stationId],
  );
  return rows[0] ?? null;
}

/**
 * Everyone a desk may call next, in that order. People with no desk yet belong to every line.
 * The order is right for desks only, because nobody has an appointment there.
 */
export async function findDeskLine(db, { id, departmentId }) {
  const { rows } = await db.query(
    `${STOP_WITH_PATIENT}
     WHERE stops.department_id = $2 AND stops.status = 'waiting'
       AND (stops.station_id = $1 OR stops.station_id IS NULL)
     ORDER BY stops.sort_time, stops.id`,
    [id, departmentId],
  );
  return rows;
}

/** Where a ticket waits now, or null when it is in no line. */
export async function findOpenStop(db, ticketId) {
  const { rows } = await db.query(
    `${STOP_WITH_PATIENT} WHERE stops.ticket_id = $1 AND ${IS_OPEN}`,
    [ticketId],
  );
  return rows[0] ?? null;
}

/** Every line where one patient waits now. They can have tickets in two clinics. */
export async function findOpenStopsOfPatient(db, patientId) {
  const { rows } = await db.query(
    `${STOP_WITH_PATIENT} WHERE tickets.patient_id = $1 AND ${IS_OPEN}`,
    [patientId],
  );
  return rows;
}

/** The last place where a ticket was, or null. */
export async function findLastStop(db, ticketId) {
  const { rows } = await db.query(
    `${STOP_WITH_PATIENT} WHERE stops.ticket_id = $1 ORDER BY stops.id DESC LIMIT 1`,
    [ticketId],
  );
  return rows[0] ?? null;
}

/**
 * The kind of place, department, station and room of a stop, and how to get there. The station
 * and the room may be null.
 */
export async function findPlaceOfStop(db, stopId, today) {
  const { rows } = await db.query(
    `SELECT departments.kind, departments.name AS "departmentName",
       departments.location, stations.name AS "stationName", rooms.name AS "roomName"
     FROM stops
     JOIN departments ON departments.id = stops.department_id
     LEFT JOIN stations ON stations.id = stops.station_id
     LEFT JOIN schedules ON schedules.station_id = stations.id
       AND schedules.weekday = extract(dow FROM $2::date)
     LEFT JOIN rooms ON rooms.id = schedules.room_id
     WHERE stops.id = $1`,
    [stopId, today],
  );
  return rows[0];
}

/** Whether a patient waits at a station now, or was seen there before. */
export async function wasInLineOf(db, { stationId, patientId }) {
  const { rowCount } = await db.query(
    `SELECT 1 FROM stops
     JOIN tickets ON tickets.id = stops.ticket_id
     WHERE stops.station_id = $1 AND tickets.patient_id = $2
       AND (stops.status = 'done' OR ${IS_OPEN})
     LIMIT 1`,
    [stationId, patientId],
  );
  return rowCount === 1;
}
