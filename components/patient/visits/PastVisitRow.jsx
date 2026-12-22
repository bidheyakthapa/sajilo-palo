import { ActionRow } from '@/components/patient/ActionRow';
import { formatDate } from '@/lib/time/clock';

/** One visit in the past. A tap opens its summary. */
export function PastVisitRow({ visit }) {
  const { id, departmentName, visitDate, patientName, doctorName } = visit;
  return (
    <ActionRow
      size="small"
      title={`${departmentName}, ${formatDate(visitDate)}`}
      detail={`${patientName}, ${doctorName}`}
      href={`/patient/visits/${id}`}
    />
  );
}
