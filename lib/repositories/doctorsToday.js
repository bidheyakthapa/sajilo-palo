/**
 * Every doctor who works at the hospital, by department. A doctor with no working days has left.
 * `startsAt` and `endsAt` are the hours of today such as '10:00:00', or null on a day off.
 * `nextDay` is the next date they are at work after today, or null if that is far away.
 */
export async function findDoctorsToday(db, today) {
  const { rows } = await db.query(
    `SELECT
       stations.id, stations.name, stations.department_id AS "departmentId",
       stations.status <> 'closed' AS "isOpen",
       week.weekdays, starts_at AS "startsAt", ends_at AS "endsAt",
       EXISTS (
         SELECT 1 FROM leaves WHERE station_id = stations.id AND $1::date BETWEEN from_date AND to_date
       ) AS "isOnLeave",
       (
         SELECT min(day)::date FROM generate_series($1::date + 1, $1::date + 60, interval '1 day') AS day
         WHERE extract(dow FROM day) = ANY (week.weekdays) AND NOT EXISTS (
           SELECT 1 FROM leaves
           WHERE station_id = stations.id AND day::date BETWEEN from_date AND to_date
         )
       ) AS "nextDay"
     FROM stations
     JOIN departments ON departments.id = stations.department_id
     JOIN LATERAL (
       SELECT array_agg(weekday ORDER BY weekday) AS weekdays
       FROM schedules WHERE station_id = stations.id
     ) AS week ON week.weekdays IS NOT NULL
     LEFT JOIN schedules
       ON schedules.station_id = stations.id AND weekday = extract(dow FROM $1::date)
     WHERE departments.kind = 'clinic'
     ORDER BY stations.id`,
    [today],
  );
  return rows;
}
