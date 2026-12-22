'use client';

import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { PatientPage } from '@/components/patient/PatientPage';
import { VisitTimes } from '@/components/patient/visits/VisitTimes';
import { PageHeading } from '@/components/ui/PageHeading';
import { formatShortDate, formatTime } from '@/lib/time/clock';

/** The page that gives a visit a time: a new one for an appointment, or one after a report. */
export function VisitTimeScreen({ title, action, timesPath, savePath, backHref }) {
  const router = useRouter();

  function finish(answer, { startsAt }) {
    toast.success(`Saved for ${formatShortDate(startsAt)}, ${formatTime(startsAt)}.`);
    router.push('/patient/visits');
  }

  return (
    <PatientPage>
      <PageHeading title={title} backHref={backHref} />
      <div className="mt-4 flex grow flex-col">
        <VisitTimes
          timesPath={timesPath}
          savePath={savePath}
          action={action}
          visitsHref="/patient/visits"
          onSuccess={finish}
        />
      </div>
    </PatientPage>
  );
}
