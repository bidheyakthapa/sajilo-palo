import { withTransaction } from '@/lib/db/transaction';
import { checkIn } from '@/lib/services/checkIn/checkIn';
import { describeNumber } from '@/lib/services/checkIn/describeNumber';
import { markCardSeen } from '@/lib/services/reception/cards';
import { now } from '@/lib/time/clock';

/** Gives a number to a patient who is in the system already, booked or not. */
export async function checkInAtReception(user, { patientId, departmentId, hasCard }) {
  // This is saved first and by itself. The card was seen, even if no number can be given.
  if (hasCard) await markCardSeen(user, patientId);

  const time = now().getTime();
  return withTransaction(async (db) =>
    describeNumber(
      db,
      await checkIn(db, { patientId, departmentId, byReception: true }, time),
      time,
    ),
  );
}
