import { PatientPage } from '@/components/patient/PatientPage';
import { PageHeading } from '@/components/ui/PageHeading';

/** Shown in the new tab when the file of a report cannot be opened. */
export default function ReportNotOpenedPage() {
  return (
    <PatientPage>
      <div className="pt-6" role="alert">
        <PageHeading title="We could not open this report" />
        <p className="mt-3">
          Close this tab and look at the first page again. If you are signed out, sign in first.
        </p>
        <p className="mt-3 text-muted">
          The lab may also have taken the report back, to send you the right one.
        </p>
      </div>
    </PatientPage>
  );
}
