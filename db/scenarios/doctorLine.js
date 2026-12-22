import { dateInNepal } from '@/lib/time/clock';
import { addFollowUp } from '@/db/seed/appointments';
import { minutesBefore } from '@/db/seed/dates';
import { addStop, addTicket, callStop } from '@/db/seed/tickets';

/**
 * Puts a walk-in in a doctor's line. `arrived`, `called` and `started` are minutes ago.
 * Without `called` or `started`, they are still waiting.
 */
export async function addWalkIn(db, now, person) {
  const { number, patient, department = 'Medicine', doctor, arrived, minutes = 10 } = person;
  const joinedAt = minutesBefore(now, arrived);
  const ticket = await addTicket(db, {
    number,
    patient,
    department,
    visitDate: dateInNepal(now),
    arrivedAt: joinedAt,
  });
  const stopId = await addStop(db, { ticketId: ticket.id, at: doctor, joinedAt, minutes });
  await callIfNeeded(db, now, stopId, person);
}

/** Puts someone with an appointment in Medicine in line. `due` is minutes ago too. */
export async function addFollowUpInLine(db, now, person) {
  const { number, patient, doctor, arrived, due, minutes = 6 } = person;
  const joinedAt = minutesBefore(now, arrived);
  const dueAt = appointmentTime(now, due);
  const today = dateInNepal(now);
  const appointment = await addFollowUp(db, today, {
    patient,
    doctor,
    startsAt: dueAt,
    status: 'arrived',
  });
  const ticket = await addTicket(db, {
    number,
    patient,
    department: 'Medicine',
    visitDate: today,
    arrivedAt: joinedAt,
    kind: 'follow_up',
    fee: 'covered',
    appointment_id: appointment.id,
  });
  await addStop(db, { ticketId: ticket.id, at: doctor, joinedAt, minutes, dueAt });
}

/**
 * An appointment some minutes ago. The seed books people at whole minutes, such as 10:45:00.
 * Using half a minute past means a scenario can never need a time that is already taken.
 */
export function appointmentTime(now, minutesAgo) {
  const time = minutesBefore(now, minutesAgo);
  time.setSeconds(30, 0);
  return time;
}

/** Calls the patient, and starts the visit too when `started` is given. */
export async function callIfNeeded(db, now, stopId, { called, started }) {
  const minutesAgo = started ?? called;
  if (minutesAgo === undefined) return;

  const calledAt = minutesBefore(now, minutesAgo);
  await callStop(db, stopId, { calledAt, startedAt: started === undefined ? null : calledAt });
}
