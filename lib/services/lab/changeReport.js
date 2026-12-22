import { ApiError } from '@/lib/api/ApiError';
import { lockDepartments } from '@/lib/db/lockDepartments';
import { getPool } from '@/lib/db/pool';
import { withTransaction } from '@/lib/db/transaction';
import { deleteReportFile, saveReportFile } from '@/lib/files/reportFiles';
import { insertAccess } from '@/lib/repositories/accessLog';
import { changeExpectedDay, findLabOrder, saveReport } from '@/lib/repositories/labOrders';
import { findOpenStop } from '@/lib/repositories/stopDetails';
import { findTicket } from '@/lib/repositories/tickets';
import { checkReportDay } from '@/lib/services/lab/reportDay';
import { findNextDepartments, sendOn } from '@/lib/services/lab/sendOn';
import { now } from '@/lib/time/clock';

/**
 * Attaches a finished report. When it was the last one of a patient who waits in the hospital,
 * they go back to their doctor's line. Returns the words for the lab.
 */
export async function attachReport(user, { orderId, result, file }) {
  await findOrder(getPool(), orderId);
  // The file is saved first, so the database can never point to a file that is not there.
  const fileName = file ? await saveReportFile(file) : null;
  try {
    return await changeOrder(user, orderId, 'report attached', (db, time) =>
      saveReport(db, orderId, { result: result || null, file: fileName, time }),
    );
  } catch (error) {
    if (fileName) await deleteReportFile(fileName);
    throw error;
  }
}

/** The report comes on another day than planned. A patient who waits for it may go home. */
export function changeReportDay(user, { orderId, expectedOn }) {
  return changeOrder(user, orderId, 'report day changed', (db, time) => {
    checkReportDay(expectedOn, time);
    return changeExpectedDay(db, orderId, expectedOn);
  });
}

function changeOrder(user, orderId, action, change) {
  const time = now().getTime();
  return withTransaction(async (db) => {
    const { ticketId, patientId } = await findOrder(db, orderId);
    // The two last reports of one patient may arrive together. With the lock, the second one
    // sees that the first is here. Without it, both would think that one is still missing.
    await lockDepartments(db, await findNextDepartments(db, ticketId));

    if (!(await change(db, time))) {
      throw new ApiError(409, 'already_attached', 'This report was already attached.');
    }
    await insertAccess(db, { staffId: user.staffId, patientId, action, time });
    const isWaitingHere = await isActiveInNoLine(db, ticketId);
    return { message: isWaitingHere ? await sendOn(db, ticketId, time) : null };
  });
}

async function findOrder(db, orderId) {
  const order = await findLabOrder(db, orderId);
  if (!order) throw new ApiError(404, 'not_found', 'We could not find this report.');
  return order;
}

async function isActiveInNoLine(db, ticketId) {
  const { status } = await findTicket(db, ticketId);
  return status === 'active' && (await findOpenStop(db, ticketId)) === null;
}
