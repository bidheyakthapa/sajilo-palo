import { hasCard } from '@/lib/repositories/priorities';

/*
 * People who are not in a doctor's line now, but may join it today. The waiting time counts them.
 * `today` is the date in Nepal, such as '2026-12-22'.
 */

/**
 * Those who still pay the fee of a clinic. `isTransfer` is true for someone whom another clinic
 * has sent. `joinedAt` is when they joined the payment line.
 */
export async function findPayingPatients(db, departmentId, today) {
  const { rows } = await db.query(
    `SELECT tickets.kind, tickets.checked_in_at AS "checkedInAt", stops.joined_at AS "joinedAt",
       tickets.department_id <> $1 AS "isTransfer",
       appointments.station_id AS "stationId",
       CASE WHEN NOT EXISTS (
         SELECT 1 FROM stops AS missed WHERE missed.ticket_id = tickets.id AND missed.status = 'missed'
       ) THEN appointments.starts_at END AS "appointmentAt",
       ${hasCard('tickets.patient_id')} AS "isPriority"
     FROM payments
     JOIN tickets ON tickets.id = payments.ticket_id
     JOIN stops ON stops.ticket_id = tickets.id AND stops.status IN ('waiting', 'called', 'serving')
     LEFT JOIN appointments ON appointments.id = tickets.appointment_id
     WHERE payments.department_id = $1 AND payments.status = 'due' AND tickets.status = 'active'
     ORDER BY tickets.id`,
    [departmentId, today],
  );
  return rows;
}

/**
 * Those who left a doctor today for tests, and whose missing reports are all due today. They may
 * still be paying, at the lab, or waiting for the report.
 */
export async function findPatientsAtLab(db, departmentId, today) {
  const { rows } = await db.query(
    `SELECT stops.station_id AS "stationId", stops.finished_at AS "leftDoctorAt",
       ${hasCard('tickets.patient_id')} AS "isPriority"
     FROM stops
     JOIN tickets ON tickets.id = stops.ticket_id
     JOIN consultations ON consultations.stop_id = stops.id
     JOIN lab_orders ON lab_orders.consultation_id = consultations.id
     JOIN tests ON tests.id = lab_orders.test_id
     WHERE stops.department_id = $1 AND tickets.status = 'active'
       AND lab_orders.status <> 'reported'
       AND (stops.finished_at AT TIME ZONE 'Asia/Kathmandu')::date = $2::date
     GROUP BY stops.id, tickets.patient_id
     HAVING max(coalesce(expected_on, $2::date + usual_days)) <= $2::date
     ORDER BY stops.id`,
    [departmentId, today],
  );
  return rows;
}

/** Today's appointments whose patient has not checked in. */
export async function findExpectedAppointments(db, departmentId, today) {
  const { rows } = await db.query(
    `SELECT appointments.kind, starts_at AS "appointmentAt", station_id AS "stationId",
       ${hasCard('appointments.patient_id')} AS "isPriority"
     FROM appointments
     JOIN stations ON stations.id = appointments.station_id
     WHERE stations.department_id = $1 AND appointments.status = 'booked'
       AND (starts_at AT TIME ZONE 'Asia/Kathmandu')::date = $2::date
     ORDER BY starts_at`,
    [departmentId, today],
  );
  return rows;
}
