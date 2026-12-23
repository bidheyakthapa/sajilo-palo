import { formatDayAndDate } from '@/lib/time/clock';

/**
 * The days in the next 30 on which the usual doctor is on leave. The system chooses who takes
 * over, so there is nothing to press here.
 */
export function DutyChanges({ changes }) {
  if (changes.length === 0) return null;
  return (
    <section className="rounded-md bg-brand-soft px-5.5 pt-4 pb-3">
      <h3 className="font-bold">When the usual doctor is on leave</h3>
      <ul>
        {changes.map(({ date, usualName, standInName }) => (
          <li key={date} className="mt-1">
            {formatDayAndDate(date)}:{' '}
            {standInName
              ? `${standInName} takes the bookings of ${usualName}.`
              : `${usualName} is away and no other doctor works, so nobody can book.`}
          </li>
        ))}
      </ul>
    </section>
  );
}
