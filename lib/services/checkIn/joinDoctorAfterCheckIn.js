import { hasPriority } from '@/lib/repositories/priorities';
import { findTicket, wasPutBack } from '@/lib/repositories/tickets';
import { findDoctorOfVisit, isDoctorHere } from '@/lib/services/checkIn/doctorAway';
import { joinDoctorLine } from '@/lib/services/queue/joinLine';
import { dateInNepal } from '@/lib/time/clock';

/**
 * Puts a ticket in the doctor's line of its own clinic, after paying or at once when the visit
 * is free. Their place counts from check-in, so the time at the payment window costs nothing.
 * It returns null when the doctor of a follow-up has gone home, and for anyone when every doctor
 * has. Then the patient is in no line, and their phone and reception ask what they want.
 */
export async function joinDoctorAfterCheckIn(db, ticketId, time) {
  const ticket = await findTicket(db, ticketId);
  const { kind, departmentId, appointmentAt: startsAt } = ticket;
  const visit = { kind, departmentId, startsAt, doctorId: ticket.appointmentStationId };
  const neededId = findNeededDoctor(ticket);
  if (neededId !== null && !(await isDoctorHere(db, visit, time))) return null;

  const ownDoctorId = neededId ?? (await findDoctorOfVisit(db, visit, time));
  const arrival = await findArrival(db, ticket, time);
  return joinDoctorLine(db, { ticketId, departmentId, arrival, ownDoctorId }, time);
}

/** The doctor whom a follow-up must see, or null for someone who can see anyone. */
export function findNeededDoctor({ kind, appointmentStationId }) {
  return kind === 'follow_up' ? appointmentStationId : null;
}

/** Someone who was put back after missing their turn has lost their appointment time. */
export async function findArrival(db, ticket, time) {
  const isPriority = await hasPriority(db, ticket.patientId, dateInNepal(time));
  const arrival = describeArrival(ticket, isPriority);
  return (await wasPutBack(db, ticket.id)) ? { ...arrival, appointmentAt: null } : arrival;
}

/** How a patient came, in the shape that the queue rules take. */
export function describeArrival({ kind, checkedInAt, appointmentAt }, isPriority) {
  return {
    kind,
    arrivedAt: checkedInAt.getTime(),
    appointmentAt: appointmentAt?.getTime() ?? null,
    isPriority,
  };
}
