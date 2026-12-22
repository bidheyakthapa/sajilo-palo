const MOST_RESULTS = 20;

/**
 * Today's visits for reception, one row for each. A visit is a ticket, or an appointment that
 * the patient has not come for yet.
 * With an empty `search`, these are the people with an appointment today, in order of time.
 * Otherwise, they are the patients with this name, phone or number, even without a visit.
 */
export async function findVisitsToday(db, { search, today }) {
  const { rows } = await db.query(
    `WITH visits AS (
       SELECT patient_id, stations.department_id, starts_at, kind,
         stations.id AS doctor_id, stations.name AS doctor_name,
         NULL::integer AS ticket_id, NULL AS code, NULL AS ticket_status
       FROM appointments
       JOIN stations ON stations.id = appointments.station_id
       WHERE appointments.status = 'booked'
         AND (starts_at AT TIME ZONE 'Asia/Kathmandu')::date = $2
       UNION ALL
       SELECT tickets.patient_id, tickets.department_id, starts_at, tickets.kind,
         stations.id, stations.name,
         tickets.id, tickets.code, tickets.status
       FROM tickets
       LEFT JOIN appointments ON appointments.id = tickets.appointment_id
       LEFT JOIN stations ON stations.id = appointments.station_id
       WHERE visit_date = $2 AND tickets.status <> 'cancelled'
     )
     SELECT
       patients.id AS "patientId", patients.name, patients.birth_year AS "birthYear",
       visits.department_id AS "departmentId", departments.name AS "departmentName",
       visits.starts_at AS "startsAt", visits.kind,
       visits.doctor_id AS "doctorId", visits.doctor_name AS "doctorName",
       visits.ticket_id AS "ticketId", visits.code, visits.ticket_status AS "ticketStatus",
       EXISTS (
         SELECT 1 FROM priorities
         WHERE priorities.patient_id = patients.id AND removed_at IS NULL
           AND (valid_until IS NULL OR valid_until >= $2)
       ) AS "hasPriority"
     FROM patients
     LEFT JOIN accounts ON accounts.id = patients.account_id
     LEFT JOIN visits ON visits.patient_id = patients.id
     LEFT JOIN departments ON departments.id = visits.department_id
     WHERE CASE WHEN $1 = '' THEN visits.starts_at IS NOT NULL
       ELSE position(lower($1) IN lower(patients.name)) > 0
         OR position($1 IN accounts.phone) = 1
         OR visits.code = upper($1) END
     ORDER BY visits.starts_at, patients.name, visits.ticket_id
     LIMIT CASE WHEN $1 = '' THEN NULL ELSE ${MOST_RESULTS} END`,
    [search, today],
  );
  return rows;
}
