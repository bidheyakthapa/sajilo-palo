import { useRef, useState } from 'react';
import { ReportRow } from '@/components/staff/counter/ReportRow';
import { SentReports } from '@/components/staff/counter/SentReports';
import { ErrorState, Loading } from '@/components/ui/ScreenStates';
import { useLiveData } from '@/lib/api/useLiveData';

/** The reports that the lab still has to send. Late ones come first, and later days are folded. */
export function ReportList() {
  const { data, error, refresh } = useLiveData('/api/lab/reports');
  const [openId, setOpenId] = useState(null);
  const heading = useRef(null);

  // After a change, the button that was pressed is gone. Without a new place for the focus, the
  // next Enter would count for the patient on the left.
  const takeFocus = () => heading.current.focus();

  if (!data) return error ? <ErrorState message={error.message} onRetry={refresh} /> : <Loading />;

  const later = data.reports.filter(({ due }) => due === 'later');
  const dueNow = data.reports.filter(({ due }) => due !== 'later');
  const showRow = (report) => (
    <ReportRow
      key={report.orderId}
      report={report}
      today={data.today}
      lastDay={data.lastDay}
      isOpen={report.orderId === openId}
      onOpen={() => setOpenId(report.orderId)}
      onClose={() => setOpenId(null)}
      onSaved={() => {
        takeFocus();
        refresh();
      }}
    />
  );

  return (
    <section className="flex flex-col gap-3.5">
      <h2 ref={heading} tabIndex={-1} className="text-subtitle font-bold">
        Reports due today
      </h2>
      <ul className="divide-y divide-line border-t-3 border-ink">{dueNow.map(showRow)}</ul>
      {dueNow.length === 0 && <p className="text-muted">No report is due now</p>}
      {later.length > 0 && (
        <Folded label={`${later.length} due on other days`}>
          <ul className="divide-y divide-line border-y border-line">{later.map(showRow)}</ul>
        </Folded>
      )}
      {data.sent.length > 0 && (
        <Folded label={`${data.sent.length} sent, not seen by the doctor`}>
          <SentReports reports={data.sent} onStart={takeFocus} onTakenBack={refresh} />
        </Folded>
      )}
    </section>
  );
}

/** A list that is closed until someone taps its name. */
function Folded({ label, children }) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <div>
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
        className="min-h-12 text-left font-medium underline decoration-1 underline-offset-5"
      >
        {label}
      </button>
      {isOpen && children}
    </div>
  );
}
