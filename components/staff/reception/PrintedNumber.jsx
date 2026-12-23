import { formatDayAndDate, formatTime } from '@/lib/time/clock';

/** The slip of paper for someone without a phone. It shows only when the page is printed. */
export function PrintedNumber({ number }) {
  const { code, patientName, departmentName, checkedInAt, goTo } = number;

  return (
    <div className="hidden pt-10 text-center print:block">
      <p>Sajilo Hospital</p>
      <p className="mt-10 text-token font-extrabold">{code}</p>
      <p className="mt-4 text-subtitle font-bold">
        {patientName}, {departmentName}
      </p>
      <p>
        {formatDayAndDate(checkedInAt)}, {formatTime(checkedInAt)}
      </p>
      <p className="mt-4 text-large font-bold">Go to {goTo}</p>
    </div>
  );
}
