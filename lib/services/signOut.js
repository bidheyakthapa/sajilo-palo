import { DESK_ROLES } from '@/lib/auth/places';
import { endSession, findSignedInUser } from '@/lib/auth/session';
import { withTransaction } from '@/lib/db/transaction';
import { leaveDesk } from '@/lib/services/desks';

/** Ends the session on this request, and frees the desk of someone who had one. */
export async function signOut(request) {
  const user = await findSignedInUser(request);
  if (!user) return;

  await withTransaction(async (db) => {
    if (DESK_ROLES.includes(user.role)) await leaveDesk(db, user);
    await endSession(db, request);
  });
}
