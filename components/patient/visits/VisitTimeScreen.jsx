'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { ChooseTimeForm } from '@/components/patient/booking/ChooseTimeForm';
import { PatientPage } from '@/components/patient/PatientPage';
import { VisitGone } from '@/components/patient/visits/VisitGone';
import { ChoiceChips } from '@/components/ui/ChoiceChips';
import { ConnectionNotice } from '@/components/ui/ConnectionNotice';
import { PageHeading } from '@/components/ui/PageHeading';
import { EmptyState, ErrorState, Loading } from '@/components/ui/ScreenStates';
import { isGone } from '@/lib/api/isGone';
import { useLiveData } from '@/lib/api/useLiveData';
import { formatShortDate, formatTime } from '@/lib/time/clock';
import { newTimeSchema } from '@/lib/validation/booking';

/**
 * Chooses a time for a visit that has its own doctor. `timesPath` lists the free times, and
 * `savePath` saves the chosen one. Someone whose doctor is away can also choose another doctor.
 */
export function VisitTimeScreen({ title, action, timesPath, savePath, backHref }) {
  const router = useRouter();
  const [doctorId, setDoctorId] = useState(null);
  const search = doctorId === null ? '' : `?doctorId=${doctorId}`;
  const { data, error, refresh } = useLiveData(`${timesPath}${search}`, { keepOldData: true });

  function finish(answer, { startsAt }) {
    toast.success(`Saved for ${formatShortDate(startsAt)}, ${formatTime(startsAt)}.`);
    router.push('/patient/visits');
  }

  return (
    <PatientPage>
      <PageHeading title={title} backHref={backHref} aside={data?.patientName} />
      {isGone(error) && <VisitGone message={error.message} />}
      {!isGone(error) && !data && (
        error ? <ErrorState message={error.message} onRetry={refresh} /> : <Loading />
      )}
      {!isGone(error) && data && (
        <div className="mt-4 flex grow flex-col gap-6.5">
          <ConnectionNotice error={error} />
          <Introduction times={data} />
          {data.doctors.length > 1 && (
            <ChoiceChips
              label="Doctor"
              columns={2}
              options={data.doctors.map(({ id, name }) => ({ value: id, label: name }))}
              value={doctorId ?? data.doctorId}
              onChange={setDoctorId}
            />
          )}
          <Times
            // Another doctor has other times, so the form starts again.
            key={data.doctorId}
            times={data}
            action={action}
            savePath={savePath}
            onSuccess={finish}
            onRefused={refresh}
          />
        </div>
      )}
    </PatientPage>
  );
}

function Introduction({ times }) {
  const { startsAt, awayDoctorName, doctorName, departmentName } = times;
  return (
    <div>
      {startsAt && (
        <p>
          Now {formatShortDate(startsAt)}, {formatTime(startsAt)}.
        </p>
      )}
      {awayDoctorName && (
        <p className="font-semibold text-danger">
          {awayDoctorName} is away. Pick another day, or another doctor.
        </p>
      )}
      <p className="mt-1 font-bold">Free times {doctorName ? `with ${doctorName}` : `in ${departmentName}`}</p>
    </div>
  );
}

function Times({ times, action, savePath, onSuccess, onRefused }) {
  if (times.days.length === 0) {
    return (
      <EmptyState title="No free times">
        There is nothing free in the next 30 days. Please ask at reception.
      </EmptyState>
    );
  }
  return (
    <ChooseTimeForm
      days={times.days}
      schema={newTimeSchema}
      path={savePath}
      values={{ doctorId: times.doctorId }}
      action={action}
      onSuccess={onSuccess}
      onRefused={onRefused}
    />
  );
}
