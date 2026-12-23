'use client';

import { Plus } from 'lucide-react';
import { PersonRow } from '@/components/patient/family/PersonRow';
import { PatientPage } from '@/components/patient/PatientPage';
import { PatientTabs } from '@/components/patient/PatientTabs';
import { Button } from '@/components/ui/Button';
import { ConnectionNotice } from '@/components/ui/ConnectionNotice';
import { PageHeading } from '@/components/ui/PageHeading';
import { ErrorState, Loading } from '@/components/ui/ScreenStates';
import { useLiveData } from '@/lib/api/useLiveData';

/** Everyone on this phone, and who has a number now. */
export function FamilyScreen() {
  const { data: people, error, refresh } = useLiveData('/api/family');

  return (
    <PatientPage>
      <div className="pt-3">
        <PageHeading title="Family" />
      </div>
      <p className="mt-3 mb-6 text-muted">
        Take a number for any of them. This phone rings for everyone.
      </p>
      {!people && (error ? <ErrorState message={error.message} onRetry={refresh} /> : <Loading />)}
      {people && (
        <>
          <ConnectionNotice error={error} />
          <ul>
            {people.map((person) => (
              <PersonRow key={person.id} person={person} />
            ))}
          </ul>
          <div className="mt-2 mb-8">
            <Button look="soft" size="medium" href="/patient/family/add">
              <span className="grow text-left">Add someone</span>
              <Plus aria-hidden="true" size={26} className="-mt-1.5" />
            </Button>
            <p className="mt-3.5 text-small text-muted">Adults must agree before you add them.</p>
          </div>
        </>
      )}
      <div className="mt-auto" />
      <PatientTabs />
    </PatientPage>
  );
}
