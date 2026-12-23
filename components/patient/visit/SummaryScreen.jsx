'use client';

import { MedicineRow } from '@/components/patient/visit/MedicineRow';
import { NextVisit } from '@/components/patient/visit/NextVisit';
import { ReportRow } from '@/components/patient/visit/ReportRow';
import { PatientPage } from '@/components/patient/PatientPage';
import { Button } from '@/components/ui/Button';
import { ConnectionNotice } from '@/components/ui/ConnectionNotice';
import { PageHeading } from '@/components/ui/PageHeading';
import { ErrorState, Loading } from '@/components/ui/ScreenStates';
import { canTryAgain } from '@/lib/api/canTryAgain';
import { useLiveData } from '@/lib/api/useLiveData';
import { formatDate } from '@/lib/time/clock';

/** What a patient takes home from one visit: the advice, medicine, reports and next visit. */
export function SummaryScreen({ id }) {
  const { data: visit, error, refresh } = useLiveData(`/api/visits/${id}`);
  if (!visit) {
    return (
      <PatientPage>
        {error ? <SummaryError error={error} onRetry={refresh} /> : <Loading />}
      </PatientPage>
    );
  }

  const { advice, medicines, reports, nextVisit } = visit;
  return (
    <PatientPage>
      <ConnectionNotice error={error} />
      <PageHeading
        title={advice?.title ?? 'Your visit'}
        backHref="/patient"
        aside={`${visit.patientName}, ${formatDate(visit.visitDate)}`}
      />
      {advice ? <Advice advice={advice} /> : <p className="mt-3">What the doctor says will show here soon.</p>}
      <ul className="mt-5 divide-y divide-line border-t border-line">
        {medicines.map((medicine) => (
          <MedicineRow key={medicine.id} medicine={medicine} />
        ))}
        {reports.map((report) => (
          <ReportRow key={report.id} report={report} />
        ))}
      </ul>
      {nextVisit && <NextVisit visit={nextVisit} />}
      <div className="mt-auto pt-7">
        <Button href="/patient" arrow>
          Done
        </Button>
      </div>
    </PatientPage>
  );
}

/** An old link, or the visit of someone else, gets a way out instead of "Try again". */
function SummaryError({ error, onRetry }) {
  if (canTryAgain(error)) return <ErrorState message={error.message} onRetry={onRetry} />;
  return (
    <>
      <ErrorState message={error.message} />
      <Button href="/patient" arrow>
        Go to the home page
      </Button>
    </>
  );
}

function Advice({ advice }) {
  const { text, earlier } = advice;
  return (
    <>
      {text && <p className="mt-3 whitespace-pre-line">{text}</p>}
      {earlier.length > 0 && (
        <div className="mt-4 text-muted">
          <h2 className="text-small font-semibold">Earlier in this visit</h2>
          {earlier.map((summary) => (
            <p key={summary} className="whitespace-pre-line">
              {summary}
            </p>
          ))}
        </div>
      )}
    </>
  );
}
