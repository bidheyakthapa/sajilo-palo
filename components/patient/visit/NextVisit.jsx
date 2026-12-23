import { formatShortDayAndDate, formatTime } from '@/lib/time/clock';

/** The teal bar with the time of the next visit to a doctor, who can be a new one. */
export function NextVisit({ visit }) {
  const { doctorName, startsAt, yearNote, isOtherDoctor } = visit;
  return (
    <div className="-mx-6 flex items-center justify-between gap-4 bg-brand px-6 pt-4 pb-3 leading-tight text-white">
      <span>
        See {doctorName}
        {!isOtherDoctor && ' again'}
      </span>
      <strong className="text-right text-subtitle leading-tight">
        {formatShortDayAndDate(startsAt)}
        {yearNote}
        <br />
        {formatTime(startsAt)}
      </strong>
    </div>
  );
}
