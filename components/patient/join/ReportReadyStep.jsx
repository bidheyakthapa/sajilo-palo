import { PatientPage } from '@/components/patient/PatientPage';
import { Button } from '@/components/ui/Button';
import { PageHeading } from '@/components/ui/PageHeading';
import { ErrorState, Loading } from '@/components/ui/ScreenStates';
import { useLiveData } from '@/lib/api/useLiveData';
import { describeOwner } from '@/lib/describeRelation';

/** For someone who would pay for a number although a free visit waits for them. */
export function ReportReadyStep({ choice, isBusy, onNormalNumber, onBack }) {
  const { person, clinic } = choice;
  const whose = describeOwner(person);
  const path = `/api/return-visits?patientId=${person.id}&departmentId=${clinic.id}`;
  const { data: report, error, refresh } = useLiveData(path);

  return (
    <PatientPage>
      <PageHeading title={`${whose} report is ready`} onBack={onBack} />
      {!report && (error ? <ErrorState message={error.message} onRetry={refresh} /> : <Loading />)}
      {report && (
        <p className="mt-5">
          {whose} visit with {report.doctorName} is free. Pick a time instead? A normal number
          costs the usual fee.
        </p>
      )}
      <div className="mt-auto flex flex-col gap-3.5 pt-8">
        {report && (
          <Button arrow href={`/patient/report/${report.ticketId}`}>
            Pick a time, free
          </Button>
        )}
        <Button look="soft" arrow disabled={isBusy} onClick={onNormalNumber}>
          Take a normal number
        </Button>
      </div>
    </PatientPage>
  );
}
