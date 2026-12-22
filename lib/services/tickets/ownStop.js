import { ApiError } from '@/lib/api/ApiError';
import { findTicket } from '@/lib/repositories/tickets';
import { lockOpenStops } from '@/lib/services/queue/lockOpenStops';

/**
 * A ticket of this account and where it waits now, after locking that line. `stop` is undefined
 * when the ticket is in no line. Nobody can change a ticket of another account.
 */
export async function lockOwnStop(db, { accountId }, ticketId) {
  const ticket = await findTicket(db, ticketId);
  if (ticket?.accountId !== accountId) {
    throw new ApiError(404, 'not_found', 'We could not find this ticket.');
  }
  return { ticket, stop: await lockStopOf(db, ticket) };
}

export async function lockStopOf(db, ticket) {
  const stops = await lockOpenStops(db, ticket.patientId);
  return stops.find((stop) => stop.ticketId === ticket.id);
}
