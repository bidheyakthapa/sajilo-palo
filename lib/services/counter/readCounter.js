import { getPool } from '@/lib/db/pool';
import { findSettings } from '@/lib/repositories/settings';
import { findCurrentStop, findDeskLine } from '@/lib/repositories/stopDetails';
import { FIND_WORK } from '@/lib/services/counter/describeWork';
import { describeNoDoctorLeft } from '@/lib/services/counter/noDoctorLeft';
import { findOwnStation } from '@/lib/services/queue/atStation';
import { now } from '@/lib/time/clock';

const MINUTE = 60 * 1000;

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
  const noDoctorLeft =
    current && station.kind === 'payment'
      ? await describeNoDoctorLeft(db, current, now().getTime())
      : null;
  // Whoever pays then has no line to go to, and reception asks what they want.
  if (noDoctorLeft) work.get(current.ticketId).then = 'Then to reception';
  return {
    stationName: station.name,
    current: current && {
      ...describe(current),
      patientName: current.patientName,
      isSlowToCome: await isSlowToCome(db, current),
      noDoctorLeft,
    },
    // Only numbers, because a name is needed only when the patient stands here.
    next: line.map(describe),
  };
}

async function isSlowToCome(db, { calledAt }) {
  const minutes = Number((await findSettings(db)).wait_for_called_minutes);
  return now().getTime() - calledAt.getTime() >= minutes * MINUTE;
}
