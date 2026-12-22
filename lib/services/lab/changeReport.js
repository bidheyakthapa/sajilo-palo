import { ApiError } from '@/lib/api/ApiError';
import { getPool } from '@/lib/db/pool';
import { deleteReportFile, saveReportFile } from '@/lib/files/reportFiles';
import { closeReportTicket, findReturnInProgress } from '@/lib/repositories/appointments';
import { changeExpectedDay, saveReport } from '@/lib/repositories/labOrders';
import { changeOrder, findOrder } from '@/lib/services/lab/changeOrder';
import { checkReportDay } from '@/lib/services/lab/reportDay';

/**
 * Attaches a finished report. When it was the last one of a patient who waits in the hospital,
 * they go back to their doctor's line. Returns the words for the lab.
 */
export async function attachReport(user, { orderId, result, file }) {
  const { ticketId } = await findOrder(getPool(), orderId);
  // The file is saved first, so the database can never point to a file that is not there.
  const fileName = file ? await saveReportFile(file) : null;
  try {
    const message = await changeOrder(user, orderId, 'report attached', async (db, time) => {
      const report = { result: result || null, file: fileName, time };
      expectNotAttached(await saveReport(db, orderId, report));
      // They may be here for another visit already. Then this doctor sees the report too.
      const appointmentId = await findReturnInProgress(db, ticketId);
      if (appointmentId !== null) await closeReportTicket(db, appointmentId);
    });
    return { message };
  } catch (error) {
    if (fileName) await deleteReportFile(fileName);
    throw error;
  }
}

/** The report comes on another day than planned. A patient who waits for it may go home. */
export async function changeReportDay(user, { orderId, expectedOn }) {
  const message = await changeOrder(user, orderId, 'report day changed', async (db, time) => {
    checkReportDay(expectedOn, time);
    expectNotAttached(await changeExpectedDay(db, orderId, expectedOn));
  });
  return { message };
}

function expectNotAttached(hasChanged) {
  if (!hasChanged) throw new ApiError(409, 'already_attached', 'This report was already attached.');
}
