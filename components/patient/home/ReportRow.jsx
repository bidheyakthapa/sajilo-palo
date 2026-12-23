import { ActionRow } from '@/components/patient/ActionRow';
import { formatDate, formatDayAndDate, formatTime } from '@/lib/time/clock';

/** A visit from another day that still waits for its report. A tap opens the date and the rest. */
export function ReportRow({ ticket }) {
  return (
    <ActionRow
      title={describeReport(ticket)}
      detail={`${ticket.departmentName}, ${formatDate(ticket.checkedInAt)}`}
      href={`/patient/ticket/${ticket.id}`}
    />
  );
}

function describeReport({ patientName, afterDoctor }) {
  const report = afterDoctor?.report;
  if (!report) return `${patientName} is waiting for a report`;

  const { nextVisit, isReady, isLate, readyOn } = report;
  if (nextVisit) {
    const { startsAt, yearNote } = nextVisit;
    return `${patientName}, ${formatDayAndDate(startsAt)}${yearNote} at ${formatTime(startsAt)}`;
  }
  if (isReady) return `${patientName}, your report is ready`;
  if (isLate) return `${patientName}, your report is taking longer`;
  return `${patientName}, report on ${formatDayAndDate(readyOn)}`;
}
