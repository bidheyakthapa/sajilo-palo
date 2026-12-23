import { formatDate } from '@/lib/time/clock';

/** One visit in the past. */
export function PastVisitRow({ visit }) {
  const { departmentName, visitDate, patientName, doctorName, status } = visit;
  const detail = [patientName, doctorName, status === 'waiting_report' && 'waiting for a report'];

  return (
    <li className="min-h-19 border-t border-line pt-3 pb-2 leading-tight">
      <p className="text-button font-bold">{`${departmentName}, ${formatDate(visitDate)}`}</p>
      <p className="mt-0.5 text-small text-muted">{detail.filter(Boolean).join(', ')}</p>
    </li>
  );
}
