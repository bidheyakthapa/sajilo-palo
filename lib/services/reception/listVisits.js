import { isTooLate } from '@/lib/algorithms/sortTime';
import { getPool } from '@/lib/db/pool';
import { findVisitsToday } from '@/lib/repositories/visitsToday';
import { readQueueRules } from '@/lib/services/queue/queueRules';
import { describeVisit, SENIOR_AGE } from '@/lib/services/reception/describeVisit';
import { ageOf } from '@/lib/time/age';
import { now, todayInNepal } from '@/lib/time/clock';

/** Today's arrivals for reception, or the patients that match a search, with the time now. */
export async function listVisits({ search }) {
  const time = now();
  const rules = await readQueueRules(getPool());
  const visits = await findVisitsToday(getPool(), { search, today: todayInNepal() });

  return {
    now: time,
    visits: visits.map(({ birthYear, ...visit }) => {
      const age = ageOf(birthYear);
      const hasCome = visit.ticketId !== null;
      const isLate = !hasCome && visit.startsAt !== null && isTooLate(visit.startsAt, time, rules);
      const maySeeCard = !visit.hasPriority && (age >= SENIOR_AGE || search !== '');
      return { ...visit, age, isLate, maySeeCard, note: describeVisit({ ...visit, age, isLate }) };
    }),
  };
}
