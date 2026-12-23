'use client';

import { DeskTiles } from '@/components/staff/admin/desks/DeskTiles';
import { PageData } from '@/components/staff/admin/PageData';
import { SetupForm } from '@/components/staff/admin/setup/SetupForm';
import { useLoadedData } from '@/lib/api/useLoadedData';

/** Fees, queue rules, lab days and desks. */
export function SetupScreen() {
  const loaded = useLoadedData('/api/admin/setup');
  return (
    <PageData loaded={loaded}>
      {(setup) => (
        <div className="grid gap-x-11 gap-y-9 lg:grid-cols-[1.12fr_1fr] lg:grid-rows-[auto_1fr]">
          <SetupForm key={loaded.round} setup={setup} onOutdated={loaded.startAgain} />
          {/* Opening a desk has its own form, and a form cannot be inside another one. */}
          <section className="flex min-w-0 flex-col gap-4">
            <h2 className="text-subtitle font-bold">Open desks</h2>
            <DeskTiles />
          </section>
        </div>
      )}
    </PageData>
  );
}
