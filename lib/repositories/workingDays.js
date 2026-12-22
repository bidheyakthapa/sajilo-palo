/**
 * The days on which a doctor works, from one date on, without their leave.
 * Each has the date and the times when the doctor starts and goes home.
 */
export async function findWorkingDays(db, stationId, { fromDate, dayCount }) {
  const { rows } = await db.query(
    `SELECT date,
       (date + starts_at) AT TIME ZONE 'Asia/Kathmandu' AS "startsAt",
       (date + ends_at) AT TIME ZONE 'Asia/Kathmandu' AS "endsAt"
     FROM (
       SELECT $2::date + number AS date FROM generate_series(0, $3::integer - 1) AS number
     ) AS days
     JOIN schedules ON station_id = $1 AND weekday = extract(dow FROM date)
     WHERE NOT EXISTS (
       SELECT 1 FROM leaves WHERE leaves.station_id = $1 AND date BETWEEN from_date AND to_date
     )
     ORDER BY date`,
    [stationId, fromDate, dayCount],
  );
  return rows;
}
