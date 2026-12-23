import { ChooseTimeForm } from '@/components/patient/booking/ChooseTimeForm';
import { PatientPage } from '@/components/patient/PatientPage';
import { ConnectionNotice } from '@/components/ui/ConnectionNotice';
import { PageHeading } from '@/components/ui/PageHeading';
import { EmptyState, ErrorState, Loading } from '@/components/ui/ScreenStates';
import { useLiveData } from '@/lib/api/useLiveData';
import { bookingSchema } from '@/lib/validation/booking';

/** The last step of booking. The list refreshes, so a time that someone takes goes away. */
export function TimeStep({ person, clinic, onBooked, onBack }) {
  const path = `/api/appointments/times?patientId=${person.id}&departmentId=${clinic.id}`;
  const { data, error, refresh } = useLiveData(path);

  return (
    <PatientPage>
      <PageHeading title="When can you come?" onBack={onBack} aside="2 of 2" savesSpace />
      {!data && (error ? <ErrorState message={error.message} onRetry={refresh} /> : <Loading />)}
      {data && (
        <p className="mt-1 text-small text-muted">
          {data.departmentName}, for {person.name}
        </p>
      )}
      {data && <ConnectionNotice error={error} />}
      {data?.days.length === 0 && (
        <EmptyState title="No free times">
          {data.departmentName} has nothing free in the next 30 days. Please ask at reception.
        </EmptyState>
      )}
      {data?.days.length > 0 && (
        <div className="mt-4 flex grow flex-col low:mt-1">
          <ChooseTimeForm
            days={data.days}
            schema={bookingSchema}
            path="/api/appointments"
            values={{ patientId: person.id, departmentId: clinic.id }}
            action="Book"
            note={`Ticket: ${data.feeNote}`}
            onSuccess={onBooked}
            onRefused={refresh}
          />
        </div>
      )}
    </PatientPage>
  );
}
