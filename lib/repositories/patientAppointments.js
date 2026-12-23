import { canBeSeen, hasOwnDoctor } from '@/lib/algorithms/bookedVisits';
import { HAS_BOOKED_IT } from '@/lib/repositories/appointments';
import { findDoctorPlans } from '@/lib/repositories/doctorPlans';
import { momentInNepal } from '@/lib/time/clock';

/*
 * Appointments as the patient sees them.
 * - `coveredUntil` is the last day that an earlier fee pays for a follow-up here.
 * - `reportTicketId` is the ticket that waits for a report, when they come back for one. Such a
 *   visit is free, and `isAfterReport` says so.
 */
const APPOINTMENTS = `
  SELECT
    appointments.id, appointments.kind, appointments.status, starts_at AS "startsAt",
    patient_id AS "patientId", patients.name AS "patientName",
    patients.account_id AS "accountId",
    stations.id AS "stationId", stations.name AS "doctorName",
    departments.id AS "departmentId", departments.name AS "departmentName",
    stays_free AS "staysFree", ticket_fee AS "ticketFee", slot_minutes AS "slotMinutes",
    (
      SELECT rooms.name FROM schedules
      JOIN rooms ON rooms.id = schedules.room_id
      WHERE schedules.station_id = stations.id AND weekday = extract(dow FROM visit.day)
    ) AS "roomName",
    (
      SELECT max(covers_until) FROM payments
      JOIN tickets ON tickets.id = payments.ticket_id
      WHERE tickets.patient_id = patients.id AND payments.department_id = departments.id
        AND payments.status IN ('paid', 'free')
    ) AS "coveredUntil",
    report.ticket_id AS "reportTicketId", report.ticket_id IS NOT NULL AS "isAfterReport"
  FROM appointments
  CROSS JOIN LATERAL (SELECT (starts_at AT TIME ZONE 'Asia/Kathmandu')::date AS day) AS visit
  JOIN patients ON patients.id = appointments.patient_id
  JOIN stations ON stations.id = appointments.station_id
  JOIN departments ON departments.id = stations.department_id
  LEFT JOIN LATERAL (
    SELECT tickets.id AS ticket_id FROM consultations
    JOIN stops ON stops.id = consultations.stop_id
    JOIN tickets ON tickets.id = stops.ticket_id
    WHERE consultations.id = from_consultation_id AND tickets.status = 'waiting_report'
  ) AS report ON true`;

/*
 * A doctor's save that can still be taken back. Until then, the phone shows the return visits as
 * they were before: not the one that the save booked, but the one that it replaced.
 */
const JUST_SAVED = `
  SELECT 1 FROM consultations
  JOIN stops ON stops.id = consultations.stop_id
  JOIN tickets ON tickets.id = stops.ticket_id
  WHERE stops.status = 'done' AND finished_at >= $3 AND tickets.patient_id = patients.id`;

/**
 * Adds `isDoctorAway`. For a follow-up it means its own doctor. A booking is for any doctor, so it
 * is only true when nobody of the department is there at that time. Without the own doctor, the
 * room is not known yet.
 */
async function addDoctorAway(db, appointments, today) {
  const plans = await findDoctorPlans(db, { today });
  return appointments.map((appointment) => {
    const { stationId, departmentId, kind, startsAt, roomName } = appointment;
    const visit = { doctorId: stationId, kind, ...momentInNepal(startsAt) };
    const clinic = plans.filter((doctor) => doctor.departmentId === departmentId);
    return {
      ...appointment,
      roomName: hasOwnDoctor(visit, clinic) ? roomName : null,
      isDoctorAway: !canBeSeen(visit, clinic),
    };
  });
}

/** Everything that an account has booked from today on, the nearest first. */
export async function findUpcomingAppointments(db, { accountId, today, savedBefore }) {
  const { rows } = await db.query(
    `${APPOINTMENTS}
     WHERE patients.account_id = $2 AND visit.day >= $1 AND (
       (appointments.status = 'booked' AND NOT EXISTS (
         ${JUST_SAVED} AND ${HAS_BOOKED_IT}
       ))
       OR (appointments.status = 'cancelled' AND EXISTS (
         ${JUST_SAVED} AND consultations.id = appointments.from_consultation_id
       ))
     )
     ORDER BY starts_at, appointments.id`,
    [today, accountId, savedBefore],
  );
  return addDoctorAway(db, rows, today);
}

/** One appointment, or null. */
export async function findAppointment(db, { id, today }) {
  const { rows } = await db.query(`${APPOINTMENTS} WHERE appointments.id = $1`, [id]);
  return (await addDoctorAway(db, rows, today))[0] ?? null;
}

/**
 * The visits of one patient from today on, in every department, the nearest first. `endsAt`
 * comes from the length of an appointment there. `exceptId` is a visit that is being moved.
 */
export async function findVisitsOfPatient(db, { patientId, today, exceptId = null }) {
  const { rows } = await db.query(
    `SELECT appointments.kind, appointments.status, starts_at AS "startsAt",
       starts_at + slot_minutes * interval '1 minute' AS "endsAt",
       departments.id AS "departmentId", departments.name AS "departmentName",
       from_consultation_id AS "fromConsultationId"
     FROM appointments
     JOIN stations ON stations.id = appointments.station_id
     JOIN departments ON departments.id = stations.department_id
     WHERE patient_id = $1 AND appointments.status IN ('booked', 'arrived')
       AND (starts_at AT TIME ZONE 'Asia/Kathmandu')::date >= $2
       AND appointments.id IS DISTINCT FROM $3
     ORDER BY starts_at`,
    [patientId, today, exceptId],
  );
  return rows;
}

/**
 * Saves an appointment and returns its id. Lock the clinic and check the time first.
 * With `staysFree` it never costs a fee, whatever day it is on.
 */
export async function insertAppointment(db, appointment) {
  const { patientId, stationId, startsAt, kind } = appointment;
  const { fromConsultationId = null, staysFree = false } = appointment;
  const { rows } = await db.query(
    `INSERT INTO appointments (patient_id, station_id, starts_at, kind, from_consultation_id,
       stays_free)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id`,
    [patientId, stationId, startsAt, kind, fromConsultationId, staysFree],
  );
  return rows[0].id;
}

/** Gives an appointment another time or doctor. Returns false if the patient has come already. */
export async function changeAppointmentTime(db, id, { stationId, startsAt, staysFree }) {
  const { rowCount } = await db.query(
    `UPDATE appointments SET station_id = $2, starts_at = $3, stays_free = $4
     WHERE id = $1 AND status = 'booked'`,
    [id, stationId, startsAt, staysFree],
  );
  return rowCount === 1;
}

/** Whether an appointment has the promise that it never costs a fee. */
export async function hasFreePromise(db, id) {
  const { rowCount } = await db.query('SELECT 1 FROM appointments WHERE id = $1 AND stays_free', [
    id,
  ]);
  return rowCount === 1;
}
