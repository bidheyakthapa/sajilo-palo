import { ReportForm } from '@/components/staff/counter/ReportForm';
import { formatDate } from '@/lib/time/clock';

/** One report that the lab still has to send. Attach opens the form under it. */
export function ReportRow({ report, today, lastDay, isOpen, onOpen, onClose, onSaved }) {
  const { code, testName, patientName, visitDate, expectedOn, due } = report;

  return (
    <li className="py-2">
      <div className="flex min-h-13 items-center gap-4">
        <span className="min-w-15.5 pt-1.5 text-code font-extrabold">{code}</span>
        <span className="grow pt-1.5 leading-tight">
          {testName}
          {/* Numbers start again each day, so an older one needs a name and a date. */}
          {visitDate !== today && (
            <span className="block text-small text-muted">
              {patientName}, {formatDate(visitDate)}
            </span>
          )}
          {due === 'late' && (
            <span className="block text-small font-semibold text-danger">
              Late since {formatDate(expectedOn)}
            </span>
          )}
          {due === 'later' && <span className="block text-small">Due {formatDate(expectedOn)}</span>}
        </span>
        <button
          type="button"
          aria-expanded={isOpen}
          aria-label={`${isOpen ? 'Close' : 'Attach'} ${testName} for ${code}`}
          onClick={isOpen ? onClose : onOpen}
          className="min-h-12 shrink-0 rounded-md border border-ink px-4 pt-1.5 text-small font-semibold hover:bg-brand-soft"
        >
          {isOpen ? 'Close' : 'Attach'}
        </button>
      </div>
      {isOpen && (
        <ReportForm
          report={report}
          today={today}
          lastDay={lastDay}
          onSaved={() => {
            onClose();
            onSaved();
          }}
        />
      )}
    </li>
  );
}
