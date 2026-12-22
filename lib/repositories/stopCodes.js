/** The numbers of everyone in a department's lines, with no names, for the screen on the wall. */
export async function findCodesOfOpenStops(db, departmentId) {
  const { rows } = await db.query(
    `SELECT stops.id, stops.station_id AS "stationId", tickets.code,
       stops.status <> 'waiting' AS "isCurrent",
       stops.status = 'called' AS "isCalled"
     FROM stops
     JOIN tickets ON tickets.id = stops.ticket_id
     WHERE stops.department_id = $1 AND stops.status IN ('waiting', 'called', 'serving')`,
    [departmentId],
  );
  return rows;
}
