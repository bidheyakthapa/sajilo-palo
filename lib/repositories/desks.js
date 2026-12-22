/** The desks of one kind of place: 'payment', 'lab' or 'pharmacy', and who sits at each. */
export async function findDesks(db, kind) {
  const { rows } = await db.query(
    `SELECT stations.id, stations.name, stations.department_id AS "departmentId",
       stations.staff_id AS "staffId", staff.name AS "staffName"
     FROM stations
     JOIN departments ON departments.id = stations.department_id
     LEFT JOIN staff ON staff.id = stations.staff_id
     WHERE departments.kind = $1
     ORDER BY stations.id`,
    [kind],
  );
  return rows;
}

/** Puts someone at a desk and opens it. */
export async function openDesk(db, stationId, staffId) {
  await db.query(
    `UPDATE stations SET staff_id = $2, status = 'open', status_until = NULL WHERE id = $1`,
    [stationId, staffId],
  );
}

/** Closes the desk where this person sits, if they have one. */
export async function closeDeskOf(db, staffId) {
  await db.query(
    `UPDATE stations SET staff_id = NULL, status = 'closed', status_until = NULL
     WHERE staff_id = $1`,
    [staffId],
  );
}
