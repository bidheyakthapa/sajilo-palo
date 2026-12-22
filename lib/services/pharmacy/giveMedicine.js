import { insertAccess } from '@/lib/repositories/accessLog';
import { findMedicinesToGive, markGiven } from '@/lib/repositories/prescriptions';
import { finishStop } from '@/lib/repositories/stopChanges';
import { findTicket } from '@/lib/repositories/tickets';
import { findDepartmentsAfterStop, sendOn } from '@/lib/services/lab/sendOn';
import { atStation, findStopOnScreen } from '@/lib/services/queue/atStation';
import { callNext } from '@/lib/services/queue/callNext';
import { expectChange } from '@/lib/services/queue/expectChange';

/**
 * The patient on the screen has all their medicine. Sends them on and calls the next one.
 * `medicines` is what the screen showed. If that is not the full list any more, nothing is saved.
 */
export function giveMedicine(user, { stopId, medicines }) {
  const work = async (db, station, time) => {
    const stop = await findStopOnScreen(db, station, stopId);
    const toGive = (await findMedicinesToGive(db, [stop.ticketId])).filter(({ isPaid }) => isPaid);
    const ids = toGive.map(({ id }) => id);
    expectChange(ids.length === medicines.length);
    expectChange(medicines.every(({ id }) => ids.includes(id)));

    expectChange(await markGiven(db, ids, time));
    const { patientId } = await findTicket(db, stop.ticketId);
    await insertAccess(db, { staffId: user.staffId, patientId, action: 'medicine', time });
    expectChange(await finishStop(db, stop.id, time));

    const message = await sendOn(db, stop.ticketId, time);
    await callNext(db, station, time);
    return { message };
  };
  return atStation(user, work, (db) => findDepartmentsAfterStop(db, stopId));
}
