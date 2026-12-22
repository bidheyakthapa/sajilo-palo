import { ApiError } from '@/lib/api/ApiError';
import { getPool } from '@/lib/db/pool';
import { firstName } from '@/lib/firstName';
import { findVisitsOfTicket } from '@/lib/repositories/consultations';
import { findOpenStop, findStopById } from '@/lib/repositories/stopDetails';
import { findActiveTicketIds, findTicket } from '@/lib/repositories/tickets';
import { describeAfterDoctor } from '@/lib/services/tickets/describeAfterDoctor';
import { describeStop } from '@/lib/services/tickets/describeWaiting';
import { now } from '@/lib/time/clock';
import { isUndoOver } from '@/lib/undoTime';

/** The visits going on now for everyone in an account, for the home page. */
export async function listActiveTickets({ accountId }) {
  const ids = await findActiveTicketIds(getPool(), accountId);
  return Promise.all(ids.map((id) => readTicket({ accountId }, id)));
}

/**
 * One ticket as the patient's phone shows it. `place` is where they wait now, or null when they
 * are in no line. `afterDoctor` is what to do next, if a doctor asked for tests or medicine.
 * Nobody can read a ticket of another account.
 */
export async function readTicket({ accountId }, ticketId) {
  const db = getPool();
  const time = now().getTime();
  const ticket = await findTicket(db, ticketId);
  if (ticket?.accountId !== accountId) {
    throw new ApiError(404, 'not_found', 'We could not find this ticket.');
  }

  const [lastVisit] = await findVisitsOfTicket(db, ticketId);
  const openStop = await findOpenStop(db, ticketId);
  const isHeld = canStillBeUndone(lastVisit, openStop, time);
  const stop = isHeld ? await findStopWithDoctor(db, lastVisit) : openStop;
  const place = stop && (await describeStop(db, stop, time));
  return {
    id: ticket.id,
    code: ticket.code,
    patientName: firstName(ticket.patientName),
    departmentName: ticket.departmentName,
    checkedInAt: ticket.checkedInAt,
    status: isHeld ? 'active' : ticket.status,
    place,
    afterDoctor: lastVisit && !isHeld ? describeNext(lastVisit, place) : null,
  };
}

/**
 * For 10 seconds the doctor may take the visit back, so the phone does not show it yet. Once
 * the next desk has called the patient, undo is not possible and they must see it at once.
 */
function canStillBeUndone(lastVisit, openStop, time) {
  if (!lastVisit || lastVisit.finishedAt === null || isUndoOver(lastVisit.finishedAt, time)) {
    return false;
  }
  return openStop === null || openStop.status === 'waiting';
}

/** Until then, the phone says that the patient is still with the doctor. */
async function findStopWithDoctor(db, { stopId }) {
  return { ...(await findStopById(db, stopId)), status: 'serving' };
}

function describeNext(lastVisit, place) {
  const isInLineForDoctor = place?.kind === 'clinic';
  const isTicketFee = place?.payment && place.payment.amount !== null;
  return isInLineForDoctor || isTicketFee ? null : describeAfterDoctor(lastVisit, place?.kind ?? null);
}
