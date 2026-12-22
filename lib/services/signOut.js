import { DESK_ROLES } from '@/lib/auth/places';
import { endSession, findSignedInUser } from '@/lib/auth/session';
import { withTransaction } from '@/lib/db/transaction';
import { openHospital } from '@/lib/services/openHospital';
import { leaveDesk } from '@/lib/services/desks';

/** Ends the session on this request, and frees the desk of someone who had one. */
export async function signOut(request) {
  await openHospital();
  await withTransaction((db) => endOldSession(db, request));
}

/**
 * The same, inside a transaction, after openHospital. Every sign-in calls it, because someone else may still be
 * signed in on this browser. A person who signs in again as themselves (`nextStaffId`)
 * keeps their desk.
 */
export async function endOldSession(db, request, nextStaffId) {
  const user = await findSignedInUser(request, db);
  if (!user) return;

  const keepsDesk = user.staffId === nextStaffId;
  if (DESK_ROLES.includes(user.role) && !keepsDesk) await leaveDesk(db, user);
  await endSession(db, request);
}
