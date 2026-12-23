/*
 * A doctor's plan, in the shape that lib/algorithms/bookedVisits.js describes, together with who
 * they are. `days`, `breaks` and `leaves` are lists. Leave that is over is left out.
 */
const DOCTORS = `
  SELECT
    stations.id, stations.name, stations.staff_id AS "staffId", staff.staff_no AS "staffNo",
    stations.department_id AS "departmentId",
    staff.pin_hash = 'blocked' AS "isBlocked",
    CASE WHEN stations.status = 'closed' THEN $1::date END AS "wentHomeOn",
    (
      SELECT coalesce(json_agg(json_build_object(
        'weekday', weekday, 'roomId', room_id,
        'startsAt', to_char(starts_at, 'HH24:MI'), 'endsAt', to_char(ends_at, 'HH24:MI')
      ) ORDER BY weekday), '[]')
      FROM schedules WHERE station_id = stations.id
    ) AS days,
    (
      SELECT coalesce(json_agg(json_build_object(
        'label', label, 'startsAt', to_char(starts_at, 'HH24:MI'), 'minutes', minutes
      ) ORDER BY starts_at, id), '[]')
      FROM breaks WHERE station_id = stations.id
    ) AS breaks,
    (
      SELECT coalesce(json_agg(json_build_object(
        'id', id, 'fromDate', from_date, 'toDate', to_date
      ) ORDER BY from_date), '[]')
      FROM leaves WHERE station_id = stations.id AND to_date >= $1
    ) AS leaves
  FROM stations
  JOIN staff ON staff.id = stations.staff_id AND staff.role = 'doctor'`;

/** Every doctor, or only those of one department. */
export async function findDoctorPlans(db, { today, departmentId = null }) {
  const { rows } = await db.query(
    `${DOCTORS} WHERE $2::integer IS NULL OR stations.department_id = $2 ORDER BY stations.id`,
    [today, departmentId],
  );
  return rows;
}

/** One doctor by the id of their station, or null. */
export async function findDoctorPlan(db, { today, id }) {
  const { rows } = await db.query(`${DOCTORS} WHERE stations.id = $2`, [today, id]);
  return rows[0] ?? null;
}

/** Adds the station of a new doctor and returns its id. It is theirs for good. */
export async function insertDoctorStation(db, { name, departmentId, staffId }) {
  const { rows } = await db.query(
    `INSERT INTO stations (name, department_id, staff_id, status)
     VALUES ($1, $2, $3, 'open') RETURNING id`,
    [name, departmentId, staffId],
  );
  return rows[0].id;
}

/** Saves the name and department. The name is kept with the person and with their line. */
export async function saveDoctorDetails(db, { id, staffId, name, departmentId }) {
  await db.query('UPDATE stations SET name = $2, department_id = $3 WHERE id = $1', [
    id,
    name,
    departmentId,
  ]);
  await db.query('UPDATE staff SET name = $2, department_id = $3 WHERE id = $1', [
    staffId,
    name,
    departmentId,
  ]);
}

/** Puts these working days in the place of the old ones. */
export async function replaceDays(db, stationId, days) {
  await db.query('DELETE FROM schedules WHERE station_id = $1', [stationId]);
  for (const { weekday, startsAt, endsAt, roomId } of days) {
    await db.query(
      `INSERT INTO schedules (station_id, weekday, starts_at, ends_at, room_id)
       VALUES ($1, $2, $3, $4, $5)`,
      [stationId, weekday, startsAt, endsAt, roomId],
    );
  }
}

/** Puts these daily breaks in the place of the old ones. */
export async function replaceBreaks(db, stationId, breaks) {
  await db.query('DELETE FROM breaks WHERE station_id = $1', [stationId]);
  for (const { label, startsAt, minutes } of breaks) {
    await db.query(
      'INSERT INTO breaks (station_id, label, starts_at, minutes) VALUES ($1, $2, $3, $4)',
      [stationId, label, startsAt, minutes],
    );
  }
}

export async function insertLeave(db, stationId, { fromDate, toDate }) {
  await db.query('INSERT INTO leaves (station_id, from_date, to_date) VALUES ($1, $2, $3)', [
    stationId,
    fromDate,
    toDate,
  ]);
}

/** Returns false if the doctor has no such leave. */
export async function deleteLeave(db, stationId, leaveId) {
  const { rowCount } = await db.query('DELETE FROM leaves WHERE id = $1 AND station_id = $2', [
    leaveId,
    stationId,
  ]);
  return rowCount === 1;
}
