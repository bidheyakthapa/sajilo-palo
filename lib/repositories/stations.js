/**
 * A department's stations, each with its schedule for one day.
 * A doctor who does not work that day has no startsAt, endsAt or roomName.
 * Desks never have them, and count as working every day.
 * `firstCallAt` is when they first called someone that day, or null.
 * @param {string} today The date in Nepal, such as '2026-12-22'
 */
export async function findStations(db, departmentId, today) {
  const { rows } = await db.query(
    `SELECT
       stations.id,
       stations.name,
       stations.staff_id AS "staffId",
       stations.status,
       stations.status_until AS "statusUntil",
       departments.kind <> 'clinic' OR schedules.station_id IS NOT NULL AS "worksToday",
       ($2::date + schedules.starts_at) AT TIME ZONE 'Asia/Kathmandu' AS "startsAt",
       ($2::date + schedules.ends_at) AT TIME ZONE 'Asia/Kathmandu' AS "endsAt",
       rooms.name AS "roomName",
       (
         SELECT min(called_at) FROM stops
         WHERE stops.station_id = stations.id
           AND (called_at AT TIME ZONE 'Asia/Kathmandu')::date = $2::date
       ) AS "firstCallAt",
       booking_duty.station_id IS NOT NULL AS "isOnBookingDuty",
       EXISTS (
         SELECT 1 FROM leaves
         WHERE leaves.station_id = stations.id AND $2::date BETWEEN from_date AND to_date
       ) AS "isOnLeave"
     FROM stations
     JOIN departments ON departments.id = stations.department_id
     LEFT JOIN schedules
       ON schedules.station_id = stations.id
       AND schedules.weekday = extract(dow FROM $2::date)
     LEFT JOIN rooms ON rooms.id = schedules.room_id
     LEFT JOIN booking_duty
       ON booking_duty.station_id = stations.id
       AND booking_duty.weekday = extract(dow FROM $2::date)
     WHERE stations.department_id = $1
     ORDER BY stations.id`,
    [departmentId, today],
  );
  return rows;
}

/** The breaks planned for a department's stations on one day. */
export async function findPlannedBreaks(db, departmentId, today) {
  const { rows } = await db.query(
    `SELECT
       breaks.station_id AS "stationId",
       ($2::date + breaks.starts_at) AT TIME ZONE 'Asia/Kathmandu' AS "startsAt",
       ($2::date + breaks.starts_at + breaks.minutes * interval '1 minute')
         AT TIME ZONE 'Asia/Kathmandu' AS "endsAt"
     FROM breaks
     JOIN stations ON stations.id = breaks.station_id
     WHERE stations.department_id = $1
     ORDER BY breaks.starts_at`,
    [departmentId, today],
  );
  return rows;
}

/** One station and the department it belongs to, or null. */
export async function findStation(db, id) {
  const { rows } = await db.query(
    `SELECT stations.id, stations.name, stations.status, staff_id AS "staffId",
       department_id AS "departmentId", departments.kind
     FROM stations
     JOIN departments ON departments.id = stations.department_id
     WHERE stations.id = $1`,
    [id],
  );
  return rows[0] ?? null;
}

/** Whether the admin has given the doctor of this station a day off on this date. */
export async function isOnLeave(db, stationId, date) {
  const { rowCount } = await db.query(
    'SELECT 1 FROM leaves WHERE station_id = $1 AND $2::date BETWEEN from_date AND to_date LIMIT 1',
    [stationId, date],
  );
  return rowCount === 1;
}

/**
 * Changes whether a station calls patients. Returns false if its status was not one of `from`.
 * `until` is when a pause or break should end.
 */
export async function changeStationStatus(db, id, { from, to, until = null }) {
  const { rowCount } = await db.query(
    `UPDATE stations SET status = $3, status_until = $4 WHERE id = $1 AND status = ANY($2)`,
    [id, from, to, until === null ? null : new Date(until)],
  );
  return rowCount === 1;
}
