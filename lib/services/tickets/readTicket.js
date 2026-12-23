import { ApiError } from '@/lib/api/ApiError';
import { withSnapshot } from '@/lib/db/transaction';
import { firstName } from '@/lib/firstName';
import { findVisitsOfTicket } from '@/lib/repositories/consultations';
import { findVisitsOfPatient } from '@/lib/repositories/patientAppointments';
import { findOpenStop, findStopById } from '@/lib/repositories/stopDetails';
import { findOpenTicketIds, findTicket } from '@/lib/repositories/tickets';
import { estimateTurn } from '@/lib/services/queue/estimateTurn';
import { describeChoice, describeStop } from '@/lib/services/tickets/describeWaiting';
import { findChoice } from '@/lib/services/tickets/findChoices';
import { readAfterDoctor } from '@/lib/services/tickets/readAfterDoctor';
import { dateInNepal, now } from '@/lib/time/clock';
import { isUndoOver, startOfUndoTime } from '@/lib/undoTime';

/** The visits going on now, and those that wait for a report, for the home page. */
export function listActiveTickets({ accountId }) {
  return withSnapshot(async (db) => {
    const time = now().getTime();
    const tickets = [];
    for (const id of await findOpenTicketIds(db, accountId, startOfUndoTime(time))) {
      const ticket = await describeTicket(db, await findTicket(db, id), time);
      tickets.push(withoutTurn(ticket));
    }
    return tickets;
  });
}

/** One ticket, for its own account only, with the time when the doctor should see them. */
export async function readTicket({ accountId }, ticketId) {
  const time = now().getTime();
  const ticket = await withSnapshot(async (db) => {
    const found = await findTicket(db, ticketId);
    if (found?.accountId !== accountId) {
      throw new ApiError(404, 'not_found', 'We could not find this ticket.');
    }
    return describeTicket(db, found, time);
  });
  if (!ticket.place?.turn) return withoutTurn(ticket);

  // The estimate takes long, so it starts after the snapshot is closed.
  const expected = await estimateTurn(ticket.place.turn, time);
  return withoutTurn({ ...ticket, place: { ...ticket.place, expected } });
}

/** `turn` is only for the server. */
function withoutTurn(ticket) {
  if (ticket.place === null) return ticket;
  const { turn, ...place } = ticket.place;
  return { ...ticket, place };
}

/**
 * A ticket as the patient's phone shows it. `place` is where they wait now, or null when they
 * are in no line. `choice` is for someone whose doctor has gone home, also while they wait. `afterDoctor` is null
 * until a doctor has sent them to the lab or pharmacy. `bookedFor` is only for a cancelled ticket.
 * Give the `db` of withSnapshot. The line changes all the time, and all reads must fit together.
 */
async function describeTicket(db, ticket, time) {
  const ticketId = ticket.id;
  const [lastVisit] = await findVisitsOfTicket(db, ticketId);
  const openStop = await findOpenStop(db, ticketId);
  const isHeld = canStillBeUndone(lastVisit, openStop, time);
  const stop = isHeld ? await findStopWithDoctor(db, lastVisit) : openStop;
  const place = stop && (await describeStop(db, stop, time));
  const choice = isHeld ? null : await findChoice(db, ticketId, time);
  return {
    id: ticket.id,
    code: ticket.code,
    patientName: firstName(ticket.patientName),
    departmentName: ticket.departmentName,
    checkedInAt: ticket.checkedInAt,
    status: isHeld ? 'active' : ticket.status,
    place,
    choice: choice && (await describeChoice(db, choice, time)),
    bookedFor: ticket.status === 'cancelled' ? await findBookedTime(db, ticket, time) : null,
    afterDoctor: isHeld || choice ? null : await readAfterDoctor(db, ticket, place),
  };
}

/**
 * The next time that is booked in the clinic of a cancelled ticket, or null. Choosing another day
 * cancels the ticket too, and then the page must not say that they can take a new number.
 */
async function findBookedTime(db, { patientId, departmentId }, time) {
  const visits = await findVisitsOfPatient(db, { patientId, today: dateInNepal(time) });
  const next = visits.find(
    (visit) =>
      visit.status === 'booked' &&
      visit.departmentId === departmentId &&
      visit.startsAt.getTime() > time,
  );
  return next?.startsAt ?? null;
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
