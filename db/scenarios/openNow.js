import { stretchDay } from '@/db/scenarios/stretchDay';
import { momentInNepal } from '@/lib/time/clock';
import { weekdayOf } from '@/lib/time/dates';

/**
 * Lets a scenario work at any time and on a day off, by making today longer for the doctors and
 * the departments. The other days keep their usual hours.
 * After about 11 at night, too little of the day is left for anyone to finish a visit.
 */
export async function openHospitalNow(db, now) {
  const { date, clock } = momentInNepal(now);
  const { rows: days } = await db.query(
    `SELECT station_id AS "stationId", weekday,
       to_char(starts_at, 'HH24:MI') AS "startsAt", to_char(ends_at, 'HH24:MI') AS "endsAt"
     FROM schedules WHERE weekday = $1`,
    [weekdayOf(date)],
  );
  for (const { stationId, weekday, ...hours } of days) {
    const { startsAt, endsAt } = stretchDay(hours, clock);
    await db.query(
      'UPDATE schedules SET starts_at = $3, ends_at = $4 WHERE station_id = $1 AND weekday = $2',
      [stationId, weekday, startsAt, endsAt],
    );
  }

  const { rows: departments } = await db.query(
    `SELECT id, to_char(closes_at, 'HH24:MI') AS "closesAt" FROM departments`,
  );
  for (const { id, closesAt } of departments) {
    const { endsAt } = stretchDay({ startsAt: clock, endsAt: closesAt }, clock);
    await db.query('UPDATE departments SET closes_at = $2 WHERE id = $1', [id, endsAt]);
  }
}
