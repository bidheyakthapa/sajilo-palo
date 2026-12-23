import { ActionRow } from '@/components/patient/ActionRow';
import { formatDate } from '@/lib/time/clock';

const REPORTS = { ready: 'report ready', missing: 'waiting for a report' };

/** One visit in the past. A tap opens its summary, or its ticket while a report is on the way. */
export function PastVisitRow({ visit }) {
  const { id, departmentName, visitDate, patientName, doctorName, title, report } = visit;
  const detail = [patientName, doctorName, report ? REPORTS[report] : title];

  return (
    <ActionRow
      size="small"
      title={`${departmentName}, ${formatDate(visitDate)}`}
      detail={detail.filter((part) => part !== null).join(', ')}
      href={report ? `/patient/ticket/${id}` : `/patient/visits/${id}`}
    />
  );
}
