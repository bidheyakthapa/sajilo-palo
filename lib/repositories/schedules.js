/** The days a doctor works, as { weekday, startsAt, endsAt } with times such as '10:00:00'. */
export async function findWorkingDays(db, stationId) {
  const { rows } = await db.query(
    `SELECT weekday, starts_at AS "startsAt", ends_at AS "endsAt"
     FROM schedules WHERE station_id = $1 ORDER BY weekday`,
    [stationId],
  );
  return rows;
}

/** The other doctors of a clinic who still work there, as { id, name }. */
export async function findOtherDoctors(db, { departmentId, stationId }) {
  const { rows } = await db.query(
    `SELECT id, name FROM stations
     WHERE department_id = $1 AND id <> $2
       AND EXISTS (SELECT 1 FROM schedules WHERE station_id = stations.id)
     ORDER BY id`,
    [departmentId, stationId],
  );
  return rows;
}
