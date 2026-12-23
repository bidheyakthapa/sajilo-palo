'use client';

import { Plus } from 'lucide-react';
import { useState } from 'react';
import { DoctorAccess } from '@/components/staff/admin/doctors/DoctorAccess';
import { DoctorForm } from '@/components/staff/admin/doctors/DoctorForm';
import { LeaveSection } from '@/components/staff/admin/doctors/LeaveSection';
import { PageData } from '@/components/staff/admin/PageData';
import { PickList, PickSection } from '@/components/staff/admin/PickList';
import { Button } from '@/components/ui/Button';
import { useLoadedData } from '@/lib/api/useLoadedData';

const NEW = 'new';

/** The doctors on the left, and everything about one of them on the right. */
export function DoctorsScreen() {
  const loaded = useLoadedData('/api/admin/doctors');
  const [chosenId, setChosenId] = useState(null);

  return (
    <PageData loaded={loaded}>
      {(data) => {
        const { doctors } = data;
        const doctor = doctors.find(({ id }) => id === chosenId) ?? doctors[0];
        const isNew = chosenId === NEW || !doctor;
        return (
          <div className="grid gap-x-11 gap-y-8 lg:grid-cols-[280px_1fr]">
            <PickSection title="Doctors">
              <PickList
                items={doctors.map(toItem)}
                chosenId={isNew ? NEW : doctor.id}
                onChoose={setChosenId}
              />
              <Button look="soft" size="medium" onClick={() => setChosenId(NEW)}>
                <Plus aria-hidden="true" size={24} className="-mt-1.5" />
                Add a doctor
              </Button>
            </PickSection>
            <section className="flex min-w-0 flex-col gap-5.5 border-line lg:border-l lg:pl-11">
              {isNew ? (
                <DoctorForm key={NEW} data={data} refresh={loaded.refresh} onAdded={setChosenId} />
              ) : (
                <OneDoctor key={doctor.id} doctor={doctor} data={data} refresh={loaded.refresh} />
              )}
            </section>
          </div>
        );
      }}
    </PageData>
  );
}

/** Someone who left has only a way back in. */
function OneDoctor({ doctor, data, refresh }) {
  if (doctor.isBlocked) return <DoctorAccess doctor={doctor} refresh={refresh} />;
  return (
    <>
      {/* The key gives the form fresh values after a save, also after one by another admin. */}
      <DoctorForm key={doctor.version} doctor={doctor} data={data} refresh={refresh} />
      <LeaveSection doctor={doctor} today={data.today} refresh={refresh} />
      <DoctorAccess doctor={doctor} refresh={refresh} />
    </>
  );
}

function toItem({ id, name, departmentName, takesBookingsToday, isBlocked }) {
  const detail = takesBookingsToday ? `${departmentName}, bookings today` : departmentName;
  return { id, title: name, detail: isBlocked ? 'Has left' : detail };
}
