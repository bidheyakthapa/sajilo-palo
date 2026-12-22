import { ApiError } from '@/lib/api/ApiError';
import { withTransaction } from '@/lib/db/transaction';
import { listTimesOfVisit } from '@/lib/services/booking/doctorChoice';
import { lockReturnVisit, saveReturnVisit } from '@/lib/services/booking/returnVisit';
import { checkIn } from '@/lib/services/checkIn/checkIn';
import { describeNumber } from '@/lib/services/checkIn/describeNumber';
import { dateInNepal, now } from '@/lib/time/clock';

/**
 * For someone who is at reception now and whose report is ready. It books the first free time
 * today and checks them in, so the visit is free and with the right doctor like any other.
 */
export function checkInForReport(user, { id, doctorId }) {
  const time = now().getTime();
  return withTransaction(async (db) => {
    const visit = await lockReturnVisit(db, user, id, time);
    const { days } = await listTimesOfVisit(db, visit, doctorId, time);
    if (days[0]?.date !== dateInNepal(time)) {
      const message = 'No free time is left today. Please pick another day.';
      throw new ApiError(409, 'day_full', message);
    }
    await saveReturnVisit(db, visit, { startsAt: days[0].times[0], doctorId }, time);

    const { patientId, departmentId } = visit;
    const arrival = { patientId, departmentId, byReception: true };
    return describeNumber(db, await checkIn(db, arrival, time), time);
  });
}
