/*
 * What really happened on the days from `fromDate` up to, but not including, `today`. Today is
 * left out, because it is not over: those who have not come yet would count as never coming.
 * `dates` is { fromDate, today }. All lengths are in minutes.
 */

const VISITS_TO_READ = 200;

const isInPeriod = (time) => `(${time} >= $1::date::timestamp AT TIME ZONE 'Asia/Kathmandu'
  AND ${time} < $2::date::timestamp AT TIME ZONE 'Asia/Kathmandu')`;
const minutesBetween = (start, end) => `extract(epoch FROM ${end} - ${start})::float / 60`;

/** Finished visits to the doctors of one department, newest first. */
export async function findDoctorVisits(db, { fromDate, today }, departmentId) {
  const { rows } = await db.query(
    `SELECT ${minutesBetween('started_at', 'finished_at')} AS minutes,
       predicted_minutes::float AS "predictedMinutes"
     FROM stops
     WHERE department_id = $3 AND status = 'done' AND started_at IS NOT NULL
       AND ${isInPeriod('finished_at')}
     ORDER BY finished_at DESC
     LIMIT ${VISITS_TO_READ}`,
    [fromDate, today, departmentId],
  );
  return rows;
}

/** From the call to the start of the visit, at every doctor. */
export async function findWalkingMinutes(db, dates) {
  return findMinutes(
    db,
    dates,
    `SELECT ${minutesBetween('called_at', 'started_at')} AS minutes
     FROM stops
     WHERE status = 'done' AND started_at > called_at AND ${isInPeriod('finished_at')}
     ORDER BY finished_at DESC`,
  );
}

/** From joining the payment line to leaving the window. */
export async function findPaymentMinutes(db, dates) {
  return findMinutes(
    db,
    dates,
    `SELECT ${minutesBetween('joined_at', 'finished_at')} AS minutes
     FROM stops JOIN departments ON departments.id = stops.department_id
     WHERE kind = 'payment' AND status = 'done' AND ${isInPeriod('finished_at')}
     ORDER BY finished_at DESC`,
  );
}

/** From leaving the doctor to being back in the same doctor's line with the reports. */
export async function findLabMinutes(db, dates) {
  return findMinutes(
    db,
    dates,
    `SELECT ${minutesBetween('max(earlier.finished_at)', 'stops.joined_at')} AS minutes
     FROM stops
     JOIN departments ON departments.id = stops.department_id AND kind = 'clinic'
     JOIN stops AS earlier ON earlier.ticket_id = stops.ticket_id AND earlier.id < stops.id
       AND earlier.department_id = stops.department_id AND earlier.status = 'done'
     WHERE ${isInPeriod('stops.joined_at')}
     GROUP BY stops.id
     ORDER BY stops.joined_at DESC`,
  );
}

/** Check-in compared with the appointment. Infinity stands for those who never came. */
export async function findMinutesAfterAppointment(db, dates) {
  return findMinutes(
    db,
    dates,
    `SELECT CASE WHEN appointments.status = 'missed' THEN 'Infinity'::float
         ELSE ${minutesBetween('starts_at', 'checked_in_at')} END AS minutes
     FROM appointments
     LEFT JOIN tickets ON tickets.appointment_id = appointments.id
     WHERE ${isInPeriod('starts_at')}
       AND (appointments.status = 'missed' OR checked_in_at IS NOT NULL)
     ORDER BY starts_at DESC`,
  );
}

async function findMinutes(db, { fromDate, today }, sql) {
  const { rows } = await db.query(`${sql} LIMIT ${VISITS_TO_READ}`, [fromDate, today]);
  return rows.map(({ minutes }) => minutes);
}

/** How many patients were called to a doctor, and how many of them missed a call. */
export async function countMissedCalls(db, { fromDate, today }) {
  const { rows } = await db.query(
    `SELECT count(*)::integer AS "all",
       (count(*) FILTER (WHERE misses > 0 OR status = 'missed'))::integer AS some
     FROM stops JOIN departments ON departments.id = stops.department_id
     WHERE kind = 'clinic' AND status IN ('done', 'missed') AND ${isInPeriod('called_at')}`,
    [fromDate, today],
  );
  return rows[0];
}

/** How many first visits a department had, and how many came back from the lab the same day. */
export async function countLabReturns(db, { fromDate, today }, departmentId) {
  const { rows } = await db.query(
    `SELECT count(*)::integer AS "all",
       (count(*) FILTER (WHERE EXISTS (
         SELECT 1 FROM stops AS later
         WHERE later.ticket_id = stops.ticket_id AND later.id > stops.id
           AND later.department_id = stops.department_id
       )))::integer AS some
     FROM stops
     WHERE department_id = $3 AND status = 'done' AND ${isInPeriod('finished_at')}
       AND NOT EXISTS (
         SELECT 1 FROM stops AS earlier
         WHERE earlier.ticket_id = stops.ticket_id AND earlier.id < stops.id
           AND earlier.department_id = stops.department_id AND earlier.status = 'done'
       )`,
    [fromDate, today, departmentId],
  );
  return rows[0];
}

/** How many walk-ins came to a department, and how many have a card that reception has seen. */
export async function countPriorityWalkIns(db, { fromDate, today }, departmentId) {
  const { rows } = await db.query(
    `SELECT count(*)::integer AS "all",
       (count(*) FILTER (WHERE EXISTS (
         SELECT 1 FROM priorities
         WHERE priorities.patient_id = tickets.patient_id AND removed_at IS NULL
       )))::integer AS some
     FROM tickets
     WHERE department_id = $3 AND kind = 'walk_in' AND visit_date >= $1 AND visit_date < $2`,
    [fromDate, today, departmentId],
  );
  return rows[0];
}

/**
 * How many walk-ins came in each hour of the day, all days together, as { hour, count }.
 * `dayCount` is on how many days the department was open.
 */
export async function countWalkInsByHour(db, { fromDate, today }, departmentId) {
  const values = [fromDate, today, departmentId];
  const { rows: hours } = await db.query(
    `SELECT extract(hour FROM checked_in_at AT TIME ZONE 'Asia/Kathmandu')::integer AS hour,
       count(*)::integer AS count
     FROM tickets
     WHERE department_id = $3 AND kind = 'walk_in' AND visit_date >= $1 AND visit_date < $2
     GROUP BY hour ORDER BY hour`,
    values,
  );
  const { rows: days } = await db.query(
    `SELECT count(DISTINCT visit_date)::integer AS "dayCount" FROM tickets
     WHERE department_id = $3 AND visit_date >= $1 AND visit_date < $2`,
    values,
  );
  return { hours, dayCount: days[0].dayCount };
}
