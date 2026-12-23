import { formatShortDayAndDate, formatTime } from '@/lib/time/clock';

/** The teal bar with the time of the next visit to a doctor. */
export function NextVisit({ visit }) {
  const { doctorName, startsAt } = visit;
  return (
    <div className="-mx-6 flex items-center justify-between gap-4 bg-brand px-6 pt-4 pb-3 leading-tight text-white">
      <span>See {doctorName} again</span>
      <strong className="text-right text-subtitle leading-tight">
        {formatShortDayAndDate(startsAt)}
        <br />
        {formatTime(startsAt)}
      </strong>
    </div>
  );
}
