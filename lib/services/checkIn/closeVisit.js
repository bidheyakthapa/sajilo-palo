import { ApiError } from '@/lib/api/ApiError';
import { changeAppointmentStatus, reopenReportTicket } from '@/lib/repositories/appointments';
import { findVisitsOfTicket } from '@/lib/repositories/consultations';
import { cancelStop } from '@/lib/repositories/stopChanges';
import { changeTicketStatus, findTicket } from '@/lib/repositories/tickets';
import { withTransaction } from '@/lib/db/transaction';
import { expectChange } from '@/lib/services/queue/expectChange';
import { lockOwnStop, lockStopOf } from '@/lib/services/tickets/ownStop';

/** A patient cancels their own visit. A time that was booked becomes free for others. */
export async function cancelOwnVisit(user, ticketId) {
  await withTransaction(async (db) => {
    const { ticket, stop } = await lockOwnStop(db, user, ticketId);
    if (stop?.status !== 'waiting') {
      const message = 'It is too late to cancel here. Please tell the staff.';
      throw new ApiError(409, 'too_late', message);
    }
    await closeVisit(db, ticket, stop, 'cancelled');
  });
}

/** Reception takes back a check-in. A booked patient is then expected again. */
export async function undoCheckIn(ticketId) {
  await withTransaction(async (db) => {
    const ticket = await findTicket(db, ticketId);
    if (!ticket) throw new ApiError(404, 'not_found', 'We could not find this ticket.');

    const stop = await lockStopOf(db, ticket);
    if (stop?.status !== 'waiting' || !stop.isFirst) {
      const message = `It is too late to undo. ${ticket.code} has already been called.`;
      throw new ApiError(409, 'too_late', message);
    }
    await closeVisit(db, ticket, stop, 'booked');
  });
}

/** `appointmentStatus` is what becomes of the appointment that the patient came for. */
async function closeVisit(db, ticket, stop, appointmentStatus) {
  expectChange(await cancelStop(db, stop.id));
  // If a doctor has seen them already, the visit did happen, so it is done and not cancelled.
  const wasSeen = (await findVisitsOfTicket(db, ticket.id)).length > 0;
  if (!wasSeen) return cancelTicket(db, ticket, appointmentStatus);
  return expectChange(await changeTicketStatus(db, ticket.id, { from: 'active', to: 'done' }));
}

/** Cancels the ticket of someone who is in no line and has not seen a doctor. */
export async function cancelTicket(db, ticket, appointmentStatus) {
  expectChange(await changeTicketStatus(db, ticket.id, { from: 'active', to: 'cancelled' }));
  if (ticket.appointmentId === null) return;

  const change = { from: 'arrived', to: appointmentStatus };
  expectChange(await changeAppointmentStatus(db, ticket.appointmentId, change));
  await reopenReportTicket(db, ticket.appointmentId);
}
