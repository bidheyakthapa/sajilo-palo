import { hasPriority } from '@/lib/repositories/priorities';
import { findTicket } from '@/lib/repositories/tickets';
import { joinDoctorLine } from '@/lib/services/queue/joinLine';
import { dateInNepal } from '@/lib/time/clock';

/**
 * Puts a ticket in the doctor's line of its own clinic, after paying or at once when the visit
 * is free. Their place counts from check-in, so the time at the payment window costs nothing.
 */
export async function joinDoctorAfterCheckIn(db, ticketId, time) {
  const ticket = await findTicket(db, ticketId);
  const isPriority = await hasPriority(db, ticket.patientId, dateInNepal(time));
  return joinDoctorLine(
    db,
    {
      ticketId,
      departmentId: ticket.departmentId,
      arrival: describeArrival(ticket, isPriority),
      ownDoctorId: ticket.appointmentStationId,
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
