import { getPool } from '@/lib/db/pool';
import { findDuePayments } from '@/lib/repositories/payments';
import { findSettings } from '@/lib/repositories/settings';
import { findCurrentStop, findDeskLine } from '@/lib/repositories/stopDetails';
import { describePayments } from '@/lib/services/counter/describePayments';
import { findOwnStation } from '@/lib/services/queue/atStation';
import { now } from '@/lib/time/clock';

const MINUTE = 60 * 1000;

/**
 * What each kind of desk must know about its patients. Each function receives the database and
 * a list of ticket ids, and returns a Map from ticket id to `work`. The screen shows
 * `work.short` in the list of who is next. The rest is up to the desk's own part of the screen.
 */
const FIND_WORK = {
  payment: findPaymentWork,
};

/** Everything on the screen of a payment window, lab desk or pharmacy counter. */
export async function readCounter(user) {
  const db = getPool();
  const station = await findOwnStation(db, user);
  const current = await findCurrentStop(db, station.id);
  const line = await findDeskLine(db, station);

  const people = current ? [current, ...line] : line;
  const work = await FIND_WORK[station.kind](
    db,
    people.map(({ ticketId }) => ticketId),
  );
  const describe = ({ id, ticketId, code }) => ({ stopId: id, code, work: work.get(ticketId) });
  return {
    stationName: station.name,
    current: current && {
      ...describe(current),
      patientName: current.patientName,
      isSlowToCome: await isSlowToCome(db, current),
    },
    // Only numbers, because a name is needed only when the patient stands here.
    next: line.map(describe),
  };
}

async function isSlowToCome(db, { calledAt }) {
  const minutes = Number((await findSettings(db)).wait_for_called_minutes);
  return now().getTime() - calledAt.getTime() >= minutes * MINUTE;
}

async function findPaymentWork(db, ticketIds) {
  const payments = await findDuePayments(db, ticketIds);
  return new Map(
    ticketIds.map((id) => [
      id,
      describePayments(payments.filter(({ ticketId }) => ticketId === id)),
    ]),
  );
}
