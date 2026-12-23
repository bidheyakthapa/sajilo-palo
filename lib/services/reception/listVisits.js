import { isTooLate } from '@/lib/algorithms/sortTime';
import { getPool } from '@/lib/db/pool';
import { findVisitsToday } from '@/lib/repositories/visitsToday';
import { findWhoIsAway } from '@/lib/services/checkIn/doctorAway';
import { readQueueRules } from '@/lib/services/queue/queueRules';
import { describeVisit, SENIOR_AGE } from '@/lib/services/reception/describeVisit';
import { ageOf } from '@/lib/time/age';
import { now, todayInNepal } from '@/lib/time/clock';

/** Today's arrivals for reception, or the patients that match a search, with the time now. */
export async function listVisits({ search }) {
  const time = now();
  const rules = await readQueueRules(getPool());
  const rows = await findVisitsToday(getPool(), { search, today: todayInNepal() });
  const isSearch = search !== '';
  const visits = await Promise.all(rows.map((row) => describeRow(row, { time, rules, isSearch })));
  return { now: time, visits };
}

async function describeRow({ birthYear, ...row }, { time, rules, isSearch }) {
  const age = ageOf(birthYear);
  const isExpected = row.ticketId === null && row.startsAt !== null;
  const visit = {
    ...row,
    age,
    isLate: isExpected && isTooLate(row.startsAt, time, rules),
    ...(isExpected ? await findWhoIsAway(getPool(), row, time.getTime()) : { isDoctorAway: false }),
    maySeeCard: !row.hasPriority && (age >= SENIOR_AGE || isSearch),
  };
  return { ...visit, note: describeVisit(visit) };
}
