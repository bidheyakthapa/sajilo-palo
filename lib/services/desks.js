import { ApiError } from '@/lib/api/ApiError';
import { lockDepartments } from '@/lib/db/lockDepartments';
import { getPool } from '@/lib/db/pool';
import { withTransaction } from '@/lib/db/transaction';
import { findDepartmentsByKind } from '@/lib/repositories/departments';
import { closeDeskOf, findDesks, openDesk } from '@/lib/repositories/desks';
import { isBlocked } from '@/lib/repositories/staff';
import { findCurrentStop } from '@/lib/repositories/stopDetails';
import { moveLineAway } from '@/lib/services/queue/moveLine';
import { now } from '@/lib/time/clock';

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
    // An admin may have blocked this person a moment ago. The desk would stay open with nobody there.
    if (await isBlocked(db, staffId)) {
      throw new ApiError(401, 'not_signed_in', 'Please sign in first.');
    }
    const desks = await findDesks(db, role);
    const desk = desks.find(({ id }) => id === stationId);
    checkDeskIsFree(desk, staffId);
    if (desk.staffId === staffId) return;

    const oldDesk = await closeOwnDesk(db, desks, staffId);
    await openDesk(db, stationId, staffId);
    if (oldDesk) await moveLineAway(db, oldDesk, now().getTime());
  });
}

/** Frees the desk of someone who is leaving. It must run inside a transaction. */
export async function leaveDesk(db, { role, staffId }) {
  await lockDesks(db, role);
  const desk = await closeOwnDesk(db, await findDesks(db, role), staffId);
  if (desk) await moveLineAway(db, desk, now().getTime());
}

/**
 * Closes the desk where someone sits and returns it, or undefined if they have none.
 * The people waiting there must then be moved.
 */
async function closeOwnDesk(db, desks, staffId) {
  const desk = desks.find((each) => each.staffId === staffId);
  if (!desk) return undefined;

  const called = await findCurrentStop(db, desk.id);
  if (called) throw new ApiError(409, 'finish_first', `Finish with ${called.code} first.`);
  await closeDeskOf(db, staffId);
  return desk;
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
