/**
 * The days on which a doctor is at work, with everything that makes a time free or not.
 * Days off and days on leave are left out, and so is today once the doctor has gone home.
 * Without a `stationId`, each day has the doctor who is on booking duty in the department.
 * `exceptAppointmentId` is an appointment that is being moved, so it does not count as taken.
 * All times are in milliseconds, as the algorithms take them.
 */
export async function findDoctorDays(db, search) {
  const { stationId = null, departmentId = null, exceptAppointmentId = null } = search;
  const { fromDate, dayCount, today } = search;
  const { rows } = await db.query(
    `SELECT
       day::date AS date,
       stations.id AS "stationId",
       ${inMilliseconds('day::date + schedules.starts_at')} AS "startsAt",
       ${inMilliseconds('day::date + schedules.ends_at')} AS "endsAt",
       slot_minutes AS "slotMinutes",
       daily_limit AS "dailyLimit",
       (
         SELECT coalesce(json_agg(json_build_object(
           'startsAt', ${inMilliseconds('day::date + breaks.starts_at')},
           'endsAt', ${inMilliseconds("day::date + breaks.starts_at + minutes * interval '1 minute'")}
         )), '[]')
         FROM breaks WHERE breaks.station_id = stations.id
       ) AS breaks,
       ARRAY(
         SELECT extract(epoch FROM appointments.starts_at)::float * 1000
         FROM appointments
         WHERE appointments.station_id = stations.id AND appointments.status <> 'cancelled'
           AND (appointments.starts_at AT TIME ZONE 'Asia/Kathmandu')::date = day::date
           AND appointments.id IS DISTINCT FROM $3
       ) AS taken
     FROM generate_series($4::date, $4::date + $5::integer - 1, interval '1 day') AS day
     JOIN schedules ON schedules.weekday = extract(dow FROM day)
     JOIN stations ON stations.id = schedules.station_id
     JOIN departments ON departments.id = stations.department_id
     LEFT JOIN booking_duty
       ON booking_duty.station_id = stations.id AND booking_duty.weekday = schedules.weekday
     WHERE CASE WHEN $1::integer IS NULL
         THEN stations.department_id = $2 AND booking_duty.station_id IS NOT NULL
         ELSE stations.id = $1 END
       AND NOT (stations.status = 'closed' AND day::date = $6)
       AND NOT EXISTS (
         SELECT 1 FROM leaves
         WHERE leaves.station_id = stations.id AND day::date BETWEEN from_date AND to_date
       )
     ORDER BY day`,
    [stationId, departmentId, exceptAppointmentId, fromDate, dayCount, today],
  );
  return rows;
}

/** Turns a time on a clock in Nepal into milliseconds. */
function inMilliseconds(localTime) {
  return `extract(epoch FROM (${localTime}) AT TIME ZONE 'Asia/Kathmandu')::float * 1000`;
}
