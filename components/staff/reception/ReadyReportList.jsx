import { Button } from '@/components/ui/Button';
import { useLiveData } from '@/lib/api/useLiveData';
import { formatDate } from '@/lib/time/clock';

/**
 * People whose report is ready and who have no time to come back. Without a search these are
 * the ones with no phone, so somebody can tell them. It never says which test it was.
 */
export function ReadyReportList({ search, chosenId, onChoose }) {
  const path = `/api/reception/ready-reports?search=${encodeURIComponent(search.trim())}`;
  const { data: reports, error } = useLiveData(path, { keepOldData: true });
  if (error && !reports) return <p className="text-small text-danger">{error.message}</p>;
  if (!reports?.length) return null;

  return (
    <div className="mt-2">
      <h2 className="mb-3 text-subtitle font-bold">Report ready</h2>
      <ul className="divide-y divide-line border-t-3 border-ink">
        {reports.map((report) => (
          <li key={report.ticketId} className="flex min-h-21 flex-wrap items-center gap-4.5 py-2.5">
            <span className="w-18.5 shrink-0 pt-1 font-bold">{report.code}</span>
            <span className="min-w-55 grow basis-55 leading-tight">
              <span className="block font-bold">{report.name}</span>
              <span className="block text-label text-muted">
                Came on {formatDate(report.visitDate)}
                {report.hasPhone ? '' : '. No phone, so please tell them'}
              </span>
            </span>
            <div className="ml-auto w-33">
              <Button
                size="small"
                disabled={report.ticketId === chosenId}
                onClick={() => onChoose(report)}
              >
                Pick a time
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
