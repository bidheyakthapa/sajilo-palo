/**
 * Every visit that is booked in a department from now on, in the shape of BookedVisit in
 * lib/algorithms/bookedVisits.js. `startsAt` is the same moment in milliseconds.
 */
export async function findBookedVisits(db, departmentId, now) {
  const { rows } = await db.query(
    `SELECT appointments.id, stations.id AS "doctorId", appointments.kind,
       extract(epoch FROM appointments.starts_at)::float * 1000 AS "startsAt",
       to_char(local_time, 'YYYY-MM-DD') AS date, to_char(local_time, 'HH24:MI') AS clock
     FROM appointments
     JOIN stations ON stations.id = appointments.station_id
     CROSS JOIN LATERAL (
       SELECT appointments.starts_at AT TIME ZONE 'Asia/Kathmandu' AS local_time
     ) AS visit
     WHERE stations.department_id = $1 AND appointments.status = 'booked'
       AND appointments.starts_at >= $2`,
    [departmentId, new Date(now)],
  );
  return rows;
}

/**
 * How many patients still need this doctor in this department: they wait in the line, have a
 * booked visit, or expect a report that this doctor asked for.
 */
export async function countPatientsOfDoctor(db, stationId) {
  const { rows } = await db.query(
    `SELECT count(DISTINCT patient_id)::integer AS count FROM (
       SELECT patient_id FROM appointments WHERE station_id = $1 AND status = 'booked'
       UNION ALL
       SELECT patient_id FROM tickets
       JOIN stops ON stops.ticket_id = tickets.id
       WHERE stops.station_id = $1 AND tickets.status IN ('active', 'waiting_report')
     ) AS patients`,
    [stationId],
  );
  return rows[0].count;
}
