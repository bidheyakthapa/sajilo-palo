'use client';

import { PageData } from '@/components/staff/admin/PageData';
import { AddStaffForm } from '@/components/staff/admin/staff/AddStaffForm';
import { StaffList } from '@/components/staff/admin/staff/StaffList';
import { useLoadedData } from '@/lib/api/useLoadedData';

/** Everyone who is not a doctor: who works here on the left, someone new on the right. */
export function StaffScreen() {
  const loaded = useLoadedData('/api/admin/staff');
  return (
    <div className="grid gap-x-11 gap-y-10 lg:grid-cols-[1fr_424px]">
      <section className="min-w-0">
        <h1 className="mb-4 text-heading font-bold">Other staff</h1>
        <PageData loaded={loaded}>
          {({ staff }) => <StaffList staff={staff} refresh={loaded.refresh} />}
        </PageData>
      </section>
      <section className="border-line lg:border-l lg:pl-11">
        <AddStaffForm onAdded={loaded.refresh} />
      </section>
    </div>
  );
}
