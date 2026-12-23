import { ApiError } from '@/lib/api/ApiError';
import { getPool } from '@/lib/db/pool';
import { firstName } from '@/lib/firstName';
import { findDuePayments } from '@/lib/repositories/payments';
import { findSettings } from '@/lib/repositories/settings';
import { findOpenStop, findPlaceOfStop } from '@/lib/repositories/stopDetails';
import { findOpenTicketIds, findTicket } from '@/lib/repositories/tickets';
import { wasJustSaved } from '@/lib/repositories/visitRecords';
import { describePayments } from '@/lib/services/counter/describePayments';
import { describePlace } from '@/lib/services/queue/describePlace';
import { findWait } from '@/lib/services/queue/findWait';
import { readAfterDoctor } from '@/lib/services/tickets/readAfterDoctor';
import { startOfUndoTime } from '@/lib/services/visits/undoTime';
import { now, todayInNepal } from '@/lib/time/clock';

const DAY = 24 * 60 * 60 * 1000;

/** The visits going on now, and those that wait for a report, for the home page. */
export async function listActiveTickets({ accountId }) {
  const ids = await findOpenTicketIds(getPool(), accountId);
  return Promise.all(ids.map((id) => readTicket({ accountId }, id)));
}

/**
 * One ticket as the patient's phone shows it. `place` is where they wait now, or null when they
 * are in no line. `afterDoctor` is null until a doctor has sent them to the lab or pharmacy.
 * Nobody can read a ticket of another account.
 */
export async function readTicket({ accountId }, ticketId) {
  const db = getPool();
  const ticket = await findTicket(db, ticketId);
  if (ticket?.accountId !== accountId) {
    throw new ApiError(404, 'not_found', 'We could not find this ticket.');
  }
  // The doctor can still take this visit back, so the phone says only that it is being saved.
  const isBeingSaved = await wasJustSaved(db, ticketId, startOfUndoTime());
  const stop = isBeingSaved ? null : await findOpenStop(db, ticketId);
  const place = stop && (await describeStop(db, stop));
  return {
    id: ticket.id,
    code: ticket.code,
    patientName: firstName(ticket.patientName),
    departmentName: ticket.departmentName,
    checkedInAt: ticket.checkedInAt,
    status: ticket.status,
    isBeingSaved,
    place,
    afterDoctor: isBeingSaved ? null : await readAfterDoctor(db, ticket, place),
  };
}

async function describeStop(db, stop) {
  const place = await findPlaceOfStop(db, stop.id, todayInNepal());
  return {
    kind: place.kind,
    name: describePlace(place),
    location: place.location,
    hasStation: stop.stationId !== null,
    isCalled: stop.status !== 'waiting',
    // The wait for a doctor is a range, and is worked out in another way.
    waitMinutes: place.kind === 'clinic' ? null : await findWait(db, stop),
    payment: place.kind === 'payment' ? await describePayment(db, stop) : null,
  };
}

async function describePayment(db, stop) {
  const { collectFor, amount } = describePayments(await findDuePayments(db, [stop.ticketId]));
  const freeDays = Number((await findSettings(db)).free_follow_up_days);
  return {
    collectFor,
    amount,
    // Only a ticket covers later visits, and only a ticket has an amount.
    freeUntil: amount === null ? null : new Date(now().getTime() + freeDays * DAY),
  };
}
