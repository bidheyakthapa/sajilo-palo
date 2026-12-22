import { ArrowRight } from 'lucide-react';
import { formatDayAndDate } from '@/lib/time/clock';

/** One test and its report: a file to open, a typed result, or the day when it should come. */
export function ReportRow({ report }) {
  const { id, name, isReady, hasFile, result, expectedOn } = report;

  return (
    <li className="py-3.5 leading-tight">
      <div className="flex min-h-9 items-center justify-between gap-4">
        <h2 className="text-button font-bold">{name} report</h2>
        {hasFile && (
          <a
            href={`/api/reports/${id}/file`}
            target="_blank"
            rel="noreferrer"
            aria-label={`Open the ${name} report`}
            className="flex min-h-12 items-center gap-2.5 font-medium"
          >
            Open
            <ArrowRight aria-hidden="true" size={26} className="-mt-2" />
          </a>
        )}
      </div>
      {result && <p className="mt-1 whitespace-pre-line">{result}</p>}
      {!isReady && (
        <p className="mt-1 text-muted">
          {expectedOn ? `Due on ${formatDayAndDate(expectedOn)}` : 'The lab has no sample yet'}
        </p>
      )}
    </li>
  );
}
