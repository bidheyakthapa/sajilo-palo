export async function findRooms(db) {
  const { rows } = await db.query('SELECT id, name FROM rooms ORDER BY id');
  return rows;
}

/**
 * Makes everyone else who wants to give out these rooms wait until this transaction ends, and
 * returns the ids of those that exist. Lock the departments first.
 */
export async function lockRooms(db, roomIds) {
  const { rows } = await db.query(
    'SELECT id FROM rooms WHERE id = ANY($1) ORDER BY id FOR NO KEY UPDATE',
    [roomIds],
  );
  return rows.map(({ id }) => id);
}

/** Who else uses any of these rooms, and when, such as { weekday: 0, startsAt: '10:00' }. */
export async function findRoomUse(db, roomIds, exceptStationId) {
  const { rows } = await db.query(
    `SELECT stations.name AS "doctorName", rooms.id AS "roomId", rooms.name AS "roomName",
       weekday, to_char(starts_at, 'HH24:MI') AS "startsAt", to_char(ends_at, 'HH24:MI') AS "endsAt"
     FROM schedules
     JOIN stations ON stations.id = schedules.station_id
     JOIN rooms ON rooms.id = schedules.room_id
     WHERE room_id = ANY($1) AND stations.id IS DISTINCT FROM $2
     ORDER BY weekday, starts_at`,
    [roomIds, exceptStationId],
  );
  return rows;
}
