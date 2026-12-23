'use client';

import { useState } from 'react';
import { DepartmentDetails } from '@/components/patient/hospital/DepartmentDetails';
import { DepartmentTabs } from '@/components/patient/hospital/DepartmentTabs';
import { PatientPage } from '@/components/patient/PatientPage';
import { PatientTabs } from '@/components/patient/PatientTabs';
import { ConnectionNotice } from '@/components/ui/ConnectionNotice';
import { PageHeading } from '@/components/ui/PageHeading';
import { ErrorState, Loading } from '@/components/ui/ScreenStates';
import { useLiveData } from '@/lib/api/useLiveData';

/** Opening times, waits, fees and doctors, one department at a time. */
export function HospitalScreen() {
  const { data, error, refresh } = useLiveData('/api/hospital');
  const [chosenId, setChosenId] = useState(null);
  const department = data?.departments.find(({ id }) => id === chosenId) ?? data?.departments[0];

  return (
    <PatientPage>
      <div className="pt-3">
        <PageHeading title={data?.title ?? 'Hospital'} />
      </div>
      {!data && (error ? <ErrorState message={error.message} onRetry={refresh} /> : <Loading />)}
      {data && (
        <>
          <p className="mt-2.5 mb-4 text-muted">Sajilo Hospital. {data.closedOn}.</p>
          <ConnectionNotice error={error} />
          <DepartmentTabs
            departments={data.departments}
            chosenId={department.id}
            onChoose={setChosenId}
          />
          <DepartmentDetails department={department} />
        </>
      )}
      <div className="mt-auto" />
      <PatientTabs />
    </PatientPage>
  );
}
