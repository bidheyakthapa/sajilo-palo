import { formatDayAndDate, formatTime } from '@/lib/time/clock';

/**
 * The slip of paper for someone without a phone. It shows only when the page is printed.
 * The way comes right after the number. On a very small paper the last lines can land on a
 * second page, and then only the name or the date is missing from the first.
 */
export function PrintedNumber({ number }) {
  const { code, patientName, departmentName, checkedInAt, goTo, location } = number;

  return (
    <div className="hidden text-center print:block">
      <p>Sajilo Hospital</p>
      <p className="mt-4 text-poster leading-[0.78] font-extrabold">{code}</p>
      <p className="mt-4 text-large leading-tight font-bold text-balance">Go to {goTo}</p>
      {location && <p className="mt-1 leading-tight text-balance">{location}</p>}
      <p className="mt-3 text-subtitle leading-tight font-bold">
        {patientName}, {departmentName}
      </p>
      <p>
        {formatDayAndDate(checkedInAt)}, {formatTime(checkedInAt)}
      </p>
    </div>
  );
}
