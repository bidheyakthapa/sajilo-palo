import { formatDayAndDate, formatTime } from '@/lib/time/clock';

/**
 * The slip of paper for someone without a phone. It shows only when the page is printed, and
 * fits on paper as small as A7, unless the name is very long.
 */
export function PrintedNumber({ number }) {
  const { code, patientName, departmentName, checkedInAt, goTo, location } = number;

  return (
    <div className="hidden text-center print:block">
      <p>Sajilo Hospital</p>
      <p className="mt-4 text-poster leading-[0.78] font-extrabold">{code}</p>
      <p className="mt-4 text-subtitle font-bold">
        {patientName}, {departmentName}
      </p>
      <p>
        {formatDayAndDate(checkedInAt)}, {formatTime(checkedInAt)}
      </p>
      <p className="mt-2 text-large leading-tight font-bold">Go to {goTo}</p>
      {location && <p className="mt-1 leading-tight text-balance">{location}</p>}
    </div>
  );
}
