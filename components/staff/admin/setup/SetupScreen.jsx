'use client';

import { PageData } from '@/components/staff/admin/PageData';
import { SetupForm } from '@/components/staff/admin/setup/SetupForm';
import { useLoadedData } from '@/lib/api/useLoadedData';

/** Fees, queue rules, lab days and desks. */
export function SetupScreen() {
  const loaded = useLoadedData('/api/admin/setup');
  return (
    <PageData loaded={loaded}>
      {(setup) => <SetupForm key={setup.version} setup={setup} refresh={loaded.refresh} />}
    </PageData>
  );
}
