import { ApiError } from '@/lib/api/ApiError';
import { changeAppointmentStatus } from '@/lib/repositories/appointments';
import { cancelStop } from '@/lib/repositories/stopChanges';
import { needsReturnVisit } from '@/lib/repositories/reportProgress';
import { changeTicketStatus, findTicket, hasSeenDoctor } from '@/lib/repositories/tickets';
import { withTransaction } from '@/lib/db/transaction';
import { settleReturnVisit } from '@/lib/services/checkIn/settleReturnVisit';
import { expectChange } from '@/lib/services/queue/expectChange';
import { lockOpenStops } from '@/lib/services/queue/lockOpenStops';

/**
 * A patient leaves the line. A time that was booked becomes free for others. After a doctor has
 * seen them, the visit really happened, so it only ends early and everything else stays.
 */
export async function cancelOwnVisit({ accountId }, ticketId) {
  await withTransaction(async (db) => {
    const ticket = await findTicket(db, ticketId);
    if (ticket?.accountId !== accountId) {
      throw new ApiError(404, 'not_found', 'We could not find this ticket.');
    }
    const stop = await lockStopOf(db, ticket);
    if (stop?.status !== 'waiting') {
      const message = 'It is too late to cancel here. Please tell the staff.';
      throw new ApiError(409, 'too_late', message);
    }
    if (await hasSeenDoctor(db, ticketId)) await endVisitEarly(db, ticket, stop);
    else await takeBackVisit(db, ticket, stop, 'cancelled');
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
    await takeBackVisit(db, ticket, stop, 'booked');
  });
}

async function lockStopOf(db, ticket) {
  const stops = await lockOpenStops(db, ticket.patientId);
  return stops.find((stop) => stop.ticketId === ticket.id);
}

/**
 * If the lab still works on a test, or no doctor has seen its report yet, the ticket waits for
 * the patient to come back. That keeps the return visit free.
 */
async function endVisitEarly(db, ticket, stop) {
  expectChange(await cancelStop(db, stop.id));
  const to = (await needsReturnVisit(db, ticket.id)) ? 'waiting_report' : 'done';
  expectChange(await changeTicketStatus(db, ticket.id, { from: 'active', to }));
}

async function takeBackVisit(db, ticket, stop, appointmentStatus) {
  expectChange(await cancelStop(db, stop.id));
  expectChange(await changeTicketStatus(db, ticket.id, { from: 'active', to: 'cancelled' }));
  if (ticket.appointmentId === null) return;

  const change = { from: 'arrived', to: appointmentStatus };
  expectChange(await changeAppointmentStatus(db, ticket.appointmentId, change));
  await settleReturnVisit(db, ticket.appointmentId);
}
