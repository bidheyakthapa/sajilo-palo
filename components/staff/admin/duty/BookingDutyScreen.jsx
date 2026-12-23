'use client';

import { DutyForm } from '@/components/staff/admin/duty/DutyForm';
import { PageData } from '@/components/staff/admin/PageData';
import { PickList, PickSection } from '@/components/staff/admin/PickList';
import { UnsavedDialog } from '@/components/staff/admin/UnsavedDialog';
import { useSafeChoice } from '@/components/staff/admin/useSafeChoice';
import { useLoadedData } from '@/lib/api/useLoadedData';

/** Who takes the booked patients of each department, day by day. */
export function BookingDutyScreen() {
  const loaded = useLoadedData('/api/admin/booking-duty');
  const { chosenId, choose, setHasChanges, leaving } = useSafeChoice();

  return (
    <PageData loaded={loaded}>
      {({ departments }) => {
        const department = departments.find(({ id }) => id === chosenId) ?? departments[0];
        return (
          <div className="grid gap-x-11 gap-y-8 lg:grid-cols-[280px_1fr]">
            <PickSection title="Booking duty">
              <PickList
                items={departments.map(toItem)}
                chosenId={department.id}
                onChoose={choose}
              />
            </PickSection>
            <section className="min-w-0 border-line lg:border-l lg:pl-11">
              <DutyForm
                key={`${department.id} ${loaded.round}`}
                department={department}
                loaded={loaded}
                onChanged={setHasChanges}
              />
            </section>
            <UnsavedDialog leaving={leaving} />
          </div>
        );
      }}
    </PageData>
  );
}

function toItem({ id, name, days }) {
  const count = days.filter(({ stationId }) => stationId !== null).length;
  const detail = count === 0 ? 'No bookings' : `Bookings on ${count} ${count === 1 ? 'day' : 'days'}`;
  return { id, title: name, detail };
}
