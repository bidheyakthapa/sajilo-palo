import { calculateDueAt } from '@/lib/algorithms/sortTime';
import { findDuePayments } from '@/lib/repositories/payments';
import { findPlaceOfStop } from '@/lib/repositories/stopDetails';
import { findTicket } from '@/lib/repositories/tickets';
import { describeArrival } from '@/lib/services/checkIn/joinDoctorAfterCheckIn';
import { describePlace } from '@/lib/services/queue/describePlace';
import { readQueueRules } from '@/lib/services/queue/queueRules';
import { dateInNepal } from '@/lib/time/clock';

/** What the phone shows, or reception prints, right after a check-in. */
export async function describeNumber(db, { ticketId, stopId }, time) {
  const ticket = await findTicket(db, ticketId);
  const place = await findPlaceOfStop(db, stopId, dateInNepal(time));
  return {
    ticketId,
    code: ticket.code,
    patientName: ticket.patientName,
    departmentName: ticket.departmentName,
    checkedInAt: ticket.checkedInAt,
    mustPay: (await findDuePayments(db, [ticketId])).length > 0,
    goTo: describePlace(place),
    location: place.location,
    lateNote: describeLateness(ticket, await readQueueRules(db)),
  };
}

function describeLateness(ticket, rules) {
  const isLate = ticket.appointmentAt && !calculateDueAt(describeArrival(ticket, false), rules);
  if (!isLate) return null;

  const start = `You came more than ${rules.lateAfterMinutes} minutes late`;
  return ticket.kind === 'booking'
    ? `${start}, so you are in the walk-in line.`
    : `${start}, so your place counts from when you arrived.`;
}
