import { ApiError } from '@/lib/api/ApiError';
import { withTransaction } from '@/lib/db/transaction';
import { listTimesOfVisit } from '@/lib/services/booking/doctorChoice';
import { lockReturnVisit, saveReturnVisit } from '@/lib/services/booking/returnVisit';
import { checkIn } from '@/lib/services/checkIn/checkIn';
import { describeNumber } from '@/lib/services/checkIn/describeNumber';
import { now } from '@/lib/time/clock';

/**
 * For someone who is at reception now and whose report is ready. It books the first free time
 * today and checks them in, so the visit is free and with the right doctor like any other.
 * `startsAt` in the answer is that time. It can be later than the one on the screen.
 */
export function checkInForReport(user, { id, doctorId }) {
  const time = now().getTime();
  return withTransaction(async (db) => {
    const visit = await lockReturnVisit(db, user, id, time);
    const { firstTimeToday, whyNotToday } = await listTimesOfVisit(db, visit, doctorId, time);
    if (!firstTimeToday) throw new ApiError(409, 'not_today', whyNotToday);
    await saveReturnVisit(db, visit, { startsAt: firstTimeToday, doctorId }, time);

    const { patientId, departmentId } = visit;
    const arrival = { patientId, departmentId, byReception: true };
    const number = await describeNumber(db, await checkIn(db, arrival, time), time);
    return { ...number, startsAt: firstTimeToday };
  });
}
