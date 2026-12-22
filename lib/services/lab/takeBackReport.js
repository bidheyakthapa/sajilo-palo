import { ApiError } from '@/lib/api/ApiError';
import { deleteReportFile } from '@/lib/files/reportFiles';
import { clearReport } from '@/lib/repositories/labOrders';
import { findReportProgress } from '@/lib/repositories/reportProgress';
import { cancelStop } from '@/lib/repositories/stopChanges';
import { findOpenStop } from '@/lib/repositories/stopDetails';
import { findTicket } from '@/lib/repositories/tickets';
import { changeOrder, findOrder } from '@/lib/services/lab/changeOrder';
import { expectChange } from '@/lib/services/queue/expectChange';

/**
 * Takes back a report that was attached to the wrong person. It leaves the patient's phone at
 * once, and the lab has to send the right one. A patient who is back in the doctor's line
 * because of it goes to where they were before.
 */
export async function takeBackReport(user, orderId) {
  let fileName = null;
  const message = await changeOrder(user, orderId, 'report taken back', async (db) => {
    const order = await findOrder(db, orderId);
    if (order.status !== 'reported') {
      throw new ApiError(409, 'not_attached', 'This report was already taken back.');
    }
    const stop = await findStopForReport(db, order);
    if (stop) expectChange(await cancelStop(db, stop.id));
    expectChange(await clearReport(db, orderId));
    fileName = order.file;
  });
  // Only now is it certain that no order points to the file any more.
  if (fileName) await deleteReportFile(fileName);
  return { message };
}

/**
 * The patient's place in the doctor's line, or null when they are not in it. Once the doctor has
 * called them, a report cannot vanish without the doctor knowing, so then it is refused.
 */
async function findStopForReport(db, { ticketId, doctorName }) {
  const { status } = await findTicket(db, ticketId);
  const report = await findReportProgress(db, ticketId); // null when the doctor has seen it
  const stop = await findOpenStop(db, ticketId);
  const isInDoctorLine = report !== null && stop?.departmentId === report.departmentId;
  const isCalled = isInDoctorLine && stop.status !== 'waiting';
  if (report === null || status === 'done' || isCalled) {
    const message = `The doctor already has this report. Please tell ${doctorName} now.`;
    throw new ApiError(409, 'doctor_has_it', message);
  }
  return isInDoctorLine ? stop : null;
}
