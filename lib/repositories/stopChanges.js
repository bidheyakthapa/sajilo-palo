/*
 * Every change names the status that it expects. It returns false when the stop had already
 * changed, for example because a button was pressed twice.
 */

/** Calls a waiting patient to their station. */
export function callStop(db, id, time) {
  return changeOne(
    db,
    `UPDATE stops SET status = 'called', called_at = $2 WHERE id = $1 AND status = 'waiting'`,
    [id, new Date(time)],
  );
}

/** Calls the same patient again. The two minutes to come start from now. */
export function callStopAgain(db, id, time) {
  return changeOne(db, `UPDATE stops SET called_at = $2 WHERE id = $1 AND status = 'called'`, [
    id,
    new Date(time),
  ]);
}

/** Starts the visit of a called patient. Only doctors do this. */
export function startStop(db, id, time) {
  return changeOne(
    db,
    `UPDATE stops SET status = 'serving', started_at = $2 WHERE id = $1 AND status = 'called'`,
    [id, new Date(time)],
  );
}

/** Puts a patient who did not come back in the line, at a new place. */
export function returnStopToLine(db, id, { sortTime, dueAt, misses }) {
  return changeOne(
    db,
    `UPDATE stops SET status = 'waiting', called_at = NULL, sort_time = $2, due_at = $3,
       misses = $4
     WHERE id = $1 AND status = 'called'`,
    [id, new Date(sortTime), dueAt === null ? null : new Date(dueAt), misses],
  );
}

/**
 * Puts the patient who is at a station now back in its line, at their old place. It does not count
 * as a missed call. This is for a station that closes while someone is there. Nothing changes if
 * nobody is, so it returns nothing.
 */
export async function returnCalledPatient(db, stationId) {
  await db.query(
    `UPDATE stops SET status = 'waiting', called_at = NULL, started_at = NULL
     WHERE station_id = $1 AND status IN ('called', 'serving')`,
    [stationId],
  );
}

/** Ends the wait of a patient who did not come a second time. */
export function missStop(db, id, time) {
  return changeOne(
    db,
    `UPDATE stops SET status = 'missed', misses = misses + 1, finished_at = $2
     WHERE id = $1 AND status = 'called'`,
    [id, new Date(time)],
  );
}

/** Ends a stop that went well. A desk has no Start button, so 'called' is fine too. */
export function finishStop(db, id, time) {
  return changeOne(
    db,
    `UPDATE stops SET status = 'done', finished_at = $2
     WHERE id = $1 AND status IN ('called', 'serving')`,
    [id, new Date(time)],
  );
}

/** Takes a waiting patient out of the line. */
export function cancelStop(db, id) {
  return changeOne(
    db,
    `UPDATE stops SET status = 'cancelled' WHERE id = $1 AND status = 'waiting'`,
    [id],
  );
}

/** Gives or takes back the head start of a waiting patient. */
export function changeHeadStart(db, id, { sortTime, hasHeadStart }) {
  return changeOne(
    db,
    `UPDATE stops SET sort_time = $2, has_head_start = $3 WHERE id = $1 AND status = 'waiting'`,
    [id, new Date(sortTime), hasHeadStart],
  );
}

async function changeOne(db, sql, values) {
  const { rowCount } = await db.query(sql, values);
  return rowCount === 1;
}
