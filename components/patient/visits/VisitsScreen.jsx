'use client';

import { PatientPage } from '@/components/patient/PatientPage';
import { PatientTabs } from '@/components/patient/PatientTabs';
import { AppointmentDetails } from '@/components/patient/visits/AppointmentDetails';
import { PastVisitRow } from '@/components/patient/visits/PastVisitRow';
import { UpcomingRow } from '@/components/patient/visits/UpcomingRow';
import { Button } from '@/components/ui/Button';
import { ConnectionNotice } from '@/components/ui/ConnectionNotice';
import { PageHeading } from '@/components/ui/PageHeading';
import { EmptyState, ErrorState, Loading } from '@/components/ui/ScreenStates';
import { useLiveData } from '@/lib/api/useLiveData';

/** The next visit of the family as a ticket, then the others to come, then the past ones. */
export function VisitsScreen() {
  const { data, error, refresh } = useLiveData('/api/visits');

  return (
    <PatientPage>
      <div className="pt-3 pb-5">
        <PageHeading title="Visits" />
      </div>
      {!data && (error ? <ErrorState message={error.message} onRetry={refresh} /> : <Loading />)}
      {data && (
        <>
          <ConnectionNotice error={error} />
          <NextVisit appointment={data.upcoming[0]} onCancelled={refresh} />
          <div className="mt-2">
            {data.upcoming.slice(1).map((appointment) => (
              <UpcomingRow key={appointment.id} appointment={appointment} />
            ))}
          </div>
          {data.past.length > 0 && <PastVisits visits={data.past} />}
        </>
      )}
      <div className="mt-auto" />
      <PatientTabs />
    </PatientPage>
  );
}

function PastVisits({ visits }) {
  return (
    <>
      <ul>
        {visits.map((visit) => (
          <PastVisitRow key={visit.id} visit={visit} />
        ))}
      </ul>
      <p className="mt-2 mb-6 text-small text-muted">
        You cannot open a past visit or its report here yet. Please ask at reception.
      </p>
    </>
  );
}

function NextVisit({ appointment, onCancelled }) {
  if (appointment) return <AppointmentDetails appointment={appointment} onCancelled={onCancelled} />;
  return (
    <>
      <EmptyState title="Nothing is booked" />
      <Button look="soft" size="medium" href="/patient/booking">
        Book a time
      </Button>
    </>
  );
}
