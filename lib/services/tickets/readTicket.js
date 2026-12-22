import { ApiError } from '@/lib/api/ApiError';
import { minutesUntilTurn } from '@/lib/algorithms/leastWork';
import { getPool } from '@/lib/db/pool';
import { firstName } from '@/lib/firstName';
import { readDepartmentLine } from '@/lib/repositories/departmentLine';
import { findDuePayments } from '@/lib/repositories/payments';
import { findSettings } from '@/lib/repositories/settings';
import { findOpenStop, findPlaceOfStop } from '@/lib/repositories/stopDetails';
import { findActiveTicketIds, findTicket } from '@/lib/repositories/tickets';
import { describePayments } from '@/lib/services/counter/describePayments';
import { describePlace } from '@/lib/services/queue/describePlace';
import { now, todayInNepal } from '@/lib/time/clock';

const DAY = 24 * 60 * 60 * 1000;

/** The visits going on now for everyone in an account, for the home page. */
export async function listActiveTickets({ accountId }) {
  const ids = await findActiveTicketIds(getPool(), accountId);
  return Promise.all(ids.map((id) => readTicket({ accountId }, id)));
}

/**
 * One ticket as the patient's phone shows it. `place` is where they wait now, or null when they
 * are in no line. Nobody can read a ticket of another account.
 */
export async function readTicket({ accountId }, ticketId) {
  const db = getPool();
  const ticket = await findTicket(db, ticketId);
  if (ticket?.accountId !== accountId) {
    throw new ApiError(404, 'not_found', 'We could not find this ticket.');
  }
  const stop = await findOpenStop(db, ticketId);
  return {
    id: ticket.id,
    code: ticket.code,
    patientName: firstName(ticket.patientName),
    departmentName: ticket.departmentName,
    checkedInAt: ticket.checkedInAt,
    status: ticket.status,
    place: stop && (await describeStop(db, stop)),
  };
}

async function describeStop(db, stop) {
  const place = await findPlaceOfStop(db, stop.id, todayInNepal());
  return {
    kind: place.kind,
    name: describePlace(place),
    hasStation: stop.stationId !== null,
    isCalled: stop.status !== 'waiting',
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
    waitMinutes: await findWait(db, stop),
  };
}

/** Minutes until a waiting patient's turn, or null when no window is open. */
async function findWait(db, stop) {
  if (stop.status !== 'waiting') return 0;
  const time = now().getTime();
  const { stations } = await readDepartmentLine(db, stop.departmentId, time);
  const station = stations.find(({ id }) => id === stop.stationId);
  const patient = station?.waiting.find(({ id }) => id === stop.id);
  if (!patient) return null;

  const others = station.waiting.filter((other) => other !== patient);
  return minutesUntilTurn(patient, { ...station, waiting: others }, time);
}
