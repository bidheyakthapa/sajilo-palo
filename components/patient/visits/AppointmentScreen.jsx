'use client';

import { useRouter } from 'next/navigation';
import { PatientPage } from '@/components/patient/PatientPage';
import { AppointmentDetails } from '@/components/patient/visits/AppointmentDetails';
import { ConnectionNotice } from '@/components/ui/ConnectionNotice';
import { PageHeading } from '@/components/ui/PageHeading';
import { ErrorState, Loading } from '@/components/ui/ScreenStates';
import { useLiveData } from '@/lib/api/useLiveData';

/** The page of one visit to come. */
export function AppointmentScreen({ id }) {
  const router = useRouter();
  const { data: appointment, error, refresh } = useLiveData(`/api/appointments/${id}`);

  return (
    <PatientPage>
      <PageHeading title="Your visit" backHref="/patient/visits" />
      {!appointment &&
        (error ? <ErrorState message={error.message} onRetry={refresh} /> : <Loading />)}
      {appointment && (
        <>
          <ConnectionNotice error={error} />
          <div className="mt-5">
            <AppointmentDetails
              appointment={appointment}
              onCancelled={() => router.push('/patient/visits')}
            />
          </div>
        </>
      )}
    </PatientPage>
  );
}
