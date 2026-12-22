'use client';

import { JoinSteps } from '@/components/patient/join/JoinSteps';
import { PatientPage } from '@/components/patient/PatientPage';
import { PageHeading } from '@/components/ui/PageHeading';
import { ErrorState, Loading } from '@/components/ui/ScreenStates';
import { useLiveData } from '@/lib/api/useLiveData';

/** "Take a number". It keeps asking whether the code was scanned, maybe in another tab. */
export function JoinScreen() {
  const { data, error, refresh } = useLiveData('/api/check-in');
  if (data) return <JoinSteps people={data.people} hasScanned={data.hasScanned} />;

  return (
    <PatientPage>
      <PageHeading title="Take a number" backHref="/patient" />
      {error ? <ErrorState message={error.message} onRetry={refresh} /> : <Loading />}
    </PatientPage>
  );
}
