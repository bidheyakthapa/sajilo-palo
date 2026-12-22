import { notFound } from 'next/navigation';
import { ProtectedPage } from '@/components/auth/ProtectedPage';
import { PatientPage } from '@/components/patient/PatientPage';
import { PatientTabs } from '@/components/patient/PatientTabs';
import { EmptyState } from '@/components/ui/ScreenStates';
import { PageHeading } from '@/components/ui/PageHeading';

const TITLES = {
  booking: 'Book a time',
  visits: 'Visits',
  family: 'Family',
  hospital: 'Hospital',
};

/**
 * Stands in for the patient pages that are not built yet. A real page, such as
 * app/patient/visits/page.jsx, takes its place by itself. Delete this after the last one.
 */
export default async function PatientPlacePage({ params }) {
  const { page } = await params;
  if (!Object.hasOwn(TITLES, page)) notFound();

  return (
    <ProtectedPage roles={['patient']}>
      {() => (
        <PatientPage>
          <PageHeading title={TITLES[page]} backHref="/patient" />
          <div className="grow">
            <EmptyState title="This page is not built yet" />
          </div>
          <PatientTabs />
        </PatientPage>
      )}
    </ProtectedPage>
  );
}
