import { lockDepartments } from '@/lib/db/lockDepartments';
import { getPool } from '@/lib/db/pool';
import { withTransaction } from '@/lib/db/transaction';
import { findAllDepartmentIds } from '@/lib/repositories/departments';
import {
  cancelOldStops,
  closeForgottenReports,
  closeOldTickets,
  missOldAppointments,
  resetStations,
} from '@/lib/repositories/morning';
import { findLastOpenedOn, saveOpenedOn } from '@/lib/repositories/settings';
import { settleReturnVisit } from '@/lib/services/checkIn/settleReturnVisit';
import { todayInNepal } from '@/lib/time/clock';

const DAYS_TO_WAIT_FOR_PATIENT = 30;

/**
 * The morning clean-up. The first request of a new day finishes what was left over and opens
 * the hospital. Every later request only sees that today's date is already saved.
 * Never call it inside a transaction. It needs a connection of its own, and if everyone holds
 * one while waiting for a second, the whole site stops.
 */
export async function openHospital() {
  const today = todayInNepal();
  if ((await findLastOpenedOn(getPool())) === today) return;

  await withTransaction(async (db) => {
    // If two requests arrive together, the second waits here and then has nothing to do.
    if (!(await saveOpenedOn(db, today))) return;

    await lockDepartments(db, await findAllDepartmentIds(db));
    await cancelOldStops(db, today);
    // No doctor saw these patients, so a return visit for a report is still free next time.
    const missed = await closeOldTickets(db, today);
    for (const appointmentId of missed) await settleReturnVisit(db, appointmentId);
    await closeForgottenReports(db, today, DAYS_TO_WAIT_FOR_PATIENT);
    await missOldAppointments(db, today);
    await resetStations(db);
  });
}
