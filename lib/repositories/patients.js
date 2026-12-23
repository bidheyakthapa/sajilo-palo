/**
 * Adds the person who owns the account, and returns their id. Their relation is 'self'.
 * Someone with no phone has no account, so `accountId` is null.
 */
export async function insertAccountHolder(db, { accountId, name, birthYear, sex }) {
  const { rows } = await db.query(
    `INSERT INTO patients (account_id, name, birth_year, sex, relation)
     VALUES ($1, $2, $3, $4, 'self')
     RETURNING id`,
    [accountId, name, birthYear, sex],
  );
  return rows[0].id;
}

/** One patient, or null. To change something, use lockPatient. */
export async function findPatient(db, id) {
  const { rows } = await db.query(
    'SELECT id, account_id AS "accountId", name FROM patients WHERE id = $1',
    [id],
  );
  return rows[0] ?? null;
}

/**
 * The newest number of someone with this name, birth year and sex who is in a line now, or null.
 * It can be another person.
 */
export async function findSamePatientInLine(db, { name, birthYear, sex }) {
  const { rows } = await db.query(
    `SELECT tickets.id AS "ticketId", stops.id AS "stopId", tickets.code, patients.name
     FROM patients
     JOIN tickets ON tickets.patient_id = patients.id
     JOIN stops ON stops.ticket_id = tickets.id
     WHERE lower(patients.name) = lower($1) AND birth_year = $2 AND sex = $3
       AND stops.status IN ('waiting', 'called', 'serving')
     ORDER BY tickets.id DESC
     LIMIT 1`,
    [name, birthYear, sex],
  );
  return rows[0] ?? null;
}

/**
 * One patient, or null. Another action that adds a number or a card for the same patient
 * waits until this one is saved. Take this lock before the lock on a department.
 */
export async function lockPatient(db, id) {
  const { rows } = await db.query(
    `SELECT id, account_id AS "accountId", name, birth_year AS "birthYear"
     FROM patients WHERE id = $1 FOR NO KEY UPDATE`,
    [id],
  );
  return rows[0] ?? null;
}

/**
 * Everyone in an account, the account holder first. Someone with an appointment today that
 * they have not come for has `bookedAt`, and the id, kind, department and doctor of it.
 */
export async function findFamily(db, accountId, today) {
  const { rows } = await db.query(
    `SELECT patients.id, patients.name, birth_year AS "birthYear", relation,
       booking.id AS "bookedId",
       booking.starts_at AS "bookedAt",
       booking.kind AS "bookedKind",
       booking.doctor_id AS "bookedDoctorId",
       booking.doctor_name AS "bookedDoctorName",
       booking.department_id AS "bookedDepartmentId",
       booking.department_name AS "bookedDepartmentName"
     FROM patients
     LEFT JOIN LATERAL (
       SELECT appointments.id, starts_at, appointments.kind, stations.id AS doctor_id,
         stations.name AS doctor_name, department_id, departments.name AS department_name
       FROM appointments
       JOIN stations ON stations.id = appointments.station_id
       JOIN departments ON departments.id = stations.department_id
       WHERE patient_id = patients.id AND appointments.status = 'booked'
         AND (starts_at AT TIME ZONE 'Asia/Kathmandu')::date = $2
       ORDER BY starts_at
       LIMIT 1
     ) AS booking ON true
     WHERE account_id = $1
     ORDER BY relation <> 'self', patients.id`,
    [accountId, today],
  );
  return rows;
}
