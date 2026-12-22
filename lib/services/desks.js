import { ApiError } from '@/lib/api/ApiError';
import { lockDepartments } from '@/lib/db/lockDepartments';
import { getPool } from '@/lib/db/pool';
import { withTransaction } from '@/lib/db/transaction';
import { findDepartmentsByKind } from '@/lib/repositories/departments';
import { closeDeskOf, findDesks, openDesk } from '@/lib/repositories/desks';

/** The desks this person may choose from. The role 'lab' works at desks of the kind 'lab'. */
export async function listDesks({ role, staffId }) {
  const desks = await findDesks(getPool(), role);
  return desks.map((desk) => ({
    id: desk.id,
    name: desk.name,
    staffName: desk.staffName,
    isYours: desk.staffId === staffId,
    isTaken: desk.staffId !== null && desk.staffId !== staffId,
  }));
}

/** Sits someone at a free desk. If they had another desk, that one becomes free. */
export async function claimDesk({ role, staffId }, stationId) {
  await withTransaction(async (db) => {
    await lockDesks(db, role);
    const desk = (await findDesks(db, role)).find(({ id }) => id === stationId);
    checkDeskIsFree(desk, staffId);
    if (desk.staffId === staffId) return;

    await closeDeskOf(db, staffId);
    await openDesk(db, stationId, staffId);
  });
}

/** Frees the desk of someone who is leaving. It must run inside a transaction. */
export async function leaveDesk(db, { role, staffId }) {
  await lockDesks(db, role);
  await closeDeskOf(db, staffId);
}

/** A desk that opens or closes changes the lines of its department, so the lock comes first. */
async function lockDesks(db, role) {
  const departments = await findDepartmentsByKind(db, role);
  await lockDepartments(db, departments.map(({ id }) => id));
}

function checkDeskIsFree(desk, staffId) {
  if (!desk) throw new ApiError(404, 'no_such_desk', 'You cannot work at this desk.');
  if (desk.staffId !== null && desk.staffId !== staffId) {
    const message = `${desk.staffName} is at ${desk.name}. Please pick another desk.`;
    throw new ApiError(409, 'desk_taken', message);
  }
}
