import { useState } from 'react';
import { ReportRow } from '@/components/staff/counter/ReportRow';
import { ErrorState, Loading } from '@/components/ui/ScreenStates';
import { useLiveData } from '@/lib/api/useLiveData';

/** The reports that the lab still has to send. Late ones come first, and later days are folded. */
export function ReportList() {
  const { data, error, refresh } = useLiveData('/api/lab/reports');
  const [showsLater, setShowsLater] = useState(false);
  const [openId, setOpenId] = useState(null);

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
      onSaved={refresh}
    />
  );

  return (
    <section className="flex flex-col gap-3.5">
      <h2 className="text-subtitle font-bold">Reports due today</h2>
      <ul className="divide-y divide-line border-t-3 border-ink">{dueNow.map(showRow)}</ul>
      {dueNow.length === 0 && <p className="text-muted">No report is due now</p>}
      {later.length > 0 && (
        <button
          type="button"
          aria-expanded={showsLater}
          onClick={() => setShowsLater(!showsLater)}
          className="min-h-12 self-start font-medium underline decoration-1 underline-offset-5"
        >
          {later.length} due on other days
        </button>
      )}
      {showsLater && <ul className="divide-y divide-line border-y border-line">{later.map(showRow)}</ul>}
    </section>
  );
}
