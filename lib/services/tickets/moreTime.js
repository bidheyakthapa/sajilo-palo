import { ApiError } from '@/lib/api/ApiError';
import { withTransaction } from '@/lib/db/transaction';
import { letOthersGoFirst } from '@/lib/services/queue/missedCall';
import { lockOwnStop } from '@/lib/services/tickets/ownStop';
import { now } from '@/lib/time/clock';

/** A called patient needs more time. Two people go first, and it does not count as a miss. */
export function askForMoreTime(user, ticketId) {
  return withTransaction(async (db) => {
    const { stop } = await lockOwnStop(db, user, ticketId);
    if (stop?.status !== 'called') {
      throw new ApiError(409, 'not_called', 'You are not being called now.');
    }
    await letOthersGoFirst(db, stop, now().getTime(), { isMiss: false });
  });
}
