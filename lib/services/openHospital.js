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
import { todayInNepal } from '@/lib/time/clock';

const DAYS_TO_WAIT_FOR_PATIENT = 30;

/**
 * The morning clean-up. The first request of a new day finishes what was left over and opens
 * the hospital. Every later request only sees that today's date is already saved.
 * Inside a transaction, give its `db`. Asking for a second connection there could freeze the
 * site, because everyone may hold one connection while waiting for another.
 */
export async function openHospital(db) {
  const today = todayInNepal();
  if ((await findLastOpenedOn(db ?? getPool())) === today) return;

  if (db) await cleanUp(db, today);
  else await withTransaction((ownDb) => cleanUp(ownDb, today));
}

async function cleanUp(db, today) {
  // If two requests arrive together, the second waits here and then has nothing to do.
  if (!(await saveOpenedOn(db, today))) return;

  await lockDepartments(db, await findAllDepartmentIds(db));
  await cancelOldStops(db, today);
  await closeOldTickets(db, today);
  await closeForgottenReports(db, today, DAYS_TO_WAIT_FOR_PATIENT);
  await missOldAppointments(db, today);
  await resetStations(db);
}
