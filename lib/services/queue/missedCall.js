import { moveBackAfterMiss } from '@/lib/algorithms/missedTurn';
import { readDepartmentLine } from '@/lib/repositories/departmentLine';
import { missStop, returnStopToLine } from '@/lib/repositories/stopChanges';
import { changeTicketStatus, findTicket } from '@/lib/repositories/tickets';
import { settleReturnVisit } from '@/lib/services/checkIn/settleReturnVisit';
import { expectChange } from '@/lib/services/queue/expectChange';
import { findOwnLine } from '@/lib/services/queue/ownLine';
import { readQueueRules } from '@/lib/services/queue/queueRules';

/**
 * A called patient did not come. The first time, they go back in the line behind the next two
 * people. The second time they leave it, and reception can put them back.
 * `stop` comes from findCurrentStop. Lock the department first.
 */
export async function handleMissedCall(db, stop, time) {
  if (stop.misses > 0) {
    expectChange(await missStop(db, stop.id, time));
    expectChange(await changeTicketStatus(db, stop.ticketId, { from: 'active', to: 'missed' }));
    await settleReturnVisit(db, (await findTicket(db, stop.ticketId)).appointmentId);
    return;
  }

  await letOthersGoFirst(db, stop, time, { isMiss: true });
}

/** Puts a called patient back in the line, behind the next two people. */
export async function letOthersGoFirst(db, stop, time, { isMiss }) {
  const line = await readDepartmentLine(db, stop.departmentId, time);
  const others = findOwnLine(line, stop.stationId);
  const patient = { sortTime: stop.sortTime.getTime(), dueAt: stop.dueAt?.getTime() ?? null };
  const newPlace = moveBackAfterMiss(patient, others, time, await readQueueRules(db));
  const misses = stop.misses + (isMiss ? 1 : 0);
  expectChange(await returnStopToLine(db, stop.id, { ...newPlace, misses }));
}
