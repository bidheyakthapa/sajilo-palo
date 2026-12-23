import { hasPriority } from '@/lib/repositories/priorities';
import { findTicket, wasPutBack } from '@/lib/repositories/tickets';
import { findDoctorOfVisit, hasDoctorLeftMeanwhile } from '@/lib/services/checkIn/doctorAway';
import { joinDoctorLine } from '@/lib/services/queue/joinLine';
import { dateInNepal } from '@/lib/time/clock';

/**
 * Puts a ticket in the doctor's line of its own clinic, after paying or at once when the visit
 * is free. Their place counts from check-in, so the time at the payment window costs nothing.
 * Someone who was put back after missing their turn has lost their appointment time.
 */
export async function joinDoctorAfterCheckIn(db, ticketId, time) {
  const ticket = await findTicket(db, ticketId);
  const isPriority = await hasPriority(db, ticket.patientId, dateInNepal(time));
  const arrival = describeArrival(ticket, isPriority);
  if (await wasPutBack(db, ticketId)) arrival.appointmentAt = null;
  const visit = {
    kind: ticket.kind,
    doctorId: ticket.appointmentStationId,
    departmentId: ticket.departmentId,
    startsAt: ticket.appointmentAt,
  };
  const hasLeft = await hasDoctorLeftMeanwhile(db, visit, ticket.checkedInAt, time);
  return joinDoctorLine(
    db,
    {
      ticketId,
      departmentId: ticket.departmentId,
      arrival,
      ownDoctorId: hasLeft ? visit.doctorId : await findDoctorOfVisit(db, visit, time),
      staysAnyway: hasLeft,
    },
    time,
  );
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
