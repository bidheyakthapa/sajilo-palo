import { useState } from 'react';
import { flushSync } from 'react-dom';
import toast from 'react-hot-toast';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { useAction } from '@/lib/api/useAction';
import { formatDate } from '@/lib/time/clock';

/** The reports that no doctor has seen yet, so one on the wrong person can still be taken back. */
export function SentReports({ reports, onStart, onTakenBack }) {
  const [asking, setAsking] = useState(null);
  const { run, isBusy } = useAction({ onError: onTakenBack });

  function takeBack() {
    const { orderId } = asking;
    // The box gives the focus back when it closes, so close it before the list takes the focus.
    flushSync(() => setAsking(null));
    onStart();
    run('/api/lab/reports/take-back', { orderId }, ({ message }) => {
      toast.success(['The report is taken back.', message].filter(Boolean).join(' '));
      return onTakenBack();
    });
  }

  return (
    <>
      <ul className="divide-y divide-line border-y border-line">
        {reports.map((report) => (
          <li key={report.orderId} className="flex min-h-17 items-center gap-4 py-2">
            <span className="min-w-15.5 pt-1.5 text-code font-extrabold">{report.code}</span>
            <span className="grow pt-1.5 leading-tight">
              {report.testName}
              <span className="block text-small text-muted">{report.patientName}</span>
            </span>
            <button
              type="button"
              disabled={isBusy}
              aria-label={`Take back ${report.testName} of ${report.patientName}`}
              onClick={() => setAsking(report)}
              className="min-h-12 shrink-0 pt-1.5 text-small font-medium text-danger underline decoration-1 underline-offset-5"
            >
              Take back
            </button>
          </li>
        ))}
      </ul>
      <ConfirmDialog
        open={asking !== null}
        title="Take back this report?"
        safeLabel="Keep the report"
        dangerLabel="Take it back"
        onSafe={() => setAsking(null)}
        onDanger={takeBack}
      >
        {asking && (
          <>
            <p className="font-semibold">
              {asking.testName} of {asking.patientName}, {asking.code} from{' '}
              {formatDate(asking.visitDate)}
            </p>
            <p className="mt-2">
              It disappears from the patient&apos;s phone now. You must then send the right report.
            </p>
          </>
        )}
      </ConfirmDialog>
    </>
  );
}
