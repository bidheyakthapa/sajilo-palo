import { dateInNepal } from '../../lib/time/clock.js';
import { weekdayOf } from '../seed/dates.js';

/**
 * Lets a scenario work late in the evening or on a day off. If a doctor's day has not begun, or has under
 * two hours left, it becomes the whole day. The same goes for closing times.
 * After about 11 at night, too little of the day is left for anyone to finish a visit.
 */
export async function openHospitalNow(db, now) {
  await db.query(
    `UPDATE schedules SET starts_at = '00:00', ends_at = '23:59'
     WHERE weekday = $1
       AND (starts_at > ($2::timestamptz AT TIME ZONE 'Asia/Kathmandu')::time
         OR ends_at - ($2::timestamptz AT TIME ZONE 'Asia/Kathmandu')::time < interval '2 hours')`,
    [weekdayOf(dateInNepal(now)), now],
  );
  await db.query(
    `UPDATE departments SET closes_at = '23:59'
     WHERE closes_at - ($1::timestamptz AT TIME ZONE 'Asia/Kathmandu')::time < interval '2 hours'`,
    [now],
  );
}
