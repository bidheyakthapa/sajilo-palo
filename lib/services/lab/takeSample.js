import { insertAccess } from '@/lib/repositories/accessLog';
import { findTestsToSample, markSampled } from '@/lib/repositories/labOrders';
import { finishStop } from '@/lib/repositories/stopChanges';
import { checkReportDay } from '@/lib/services/lab/reportDay';
import { findDepartmentsAfterStop, sendOn } from '@/lib/services/lab/sendOn';
import { atStation, findStopOnScreen } from '@/lib/services/queue/atStation';
import { callNext } from '@/lib/services/queue/callNext';
import { expectChange } from '@/lib/services/queue/expectChange';

/**
 * The lab has taken every sample of the patient on the screen. Saves the day of each report,
 * sends the patient on and calls the next one. `tests` is a list of { orderId, expectedOn }.
 */
export function takeSample(user, { stopId, tests }) {
  const work = async (db, station, time) => {
    const stop = await findStopOnScreen(db, station, stopId);
    const orders = await findTestsToSample(db, [stop.ticketId]);
    expectChange(orders.length === tests.length);

    for (const { id, patientId } of orders) {
      const index = tests.findIndex(({ orderId }) => orderId === id);
      expectChange(index !== -1);
      const { expectedOn } = tests[index];
      checkReportDay(expectedOn, time, `tests.${index}.expectedOn`);
      expectChange(await markSampled(db, id, expectedOn));
      await insertAccess(db, { staffId: user.staffId, patientId, action: 'sample', time });
    }
    expectChange(await finishStop(db, stop.id, time));

    const message = await sendOn(db, stop.ticketId, time);
    await callNext(db, station, time);
    return { message };
  };
  return atStation(user, work, (db) => findDepartmentsAfterStop(db, stopId));
}
