/** The usual booking doctor of every weekday, as { departmentId, weekday, stationId }. */
export async function findBookingDuty(db) {
  const { rows } = await db.query(
    `SELECT department_id AS "departmentId", weekday, station_id AS "stationId"
     FROM booking_duty ORDER BY department_id, weekday`,
  );
  return rows;
}

/** The usual doctors of one department from that list, as a Map from weekday to station id. */
export function dutyOf(duty, departmentId) {
  const own = duty.filter((each) => each.departmentId === departmentId);
  return new Map(own.map(({ weekday, stationId }) => [weekday, stationId]));
}

/** Chooses the booking doctor of one weekday. With no `stationId`, nobody takes bookings. */
export async function saveBookingDoctor(db, { departmentId, weekday, stationId }) {
  await db.query('DELETE FROM booking_duty WHERE department_id = $1 AND weekday = $2', [
    departmentId,
    weekday,
  ]);
  if (stationId === null) return;
  await db.query(
    'INSERT INTO booking_duty (department_id, weekday, station_id) VALUES ($1, $2, $3)',
    [departmentId, weekday, stationId],
  );
}
