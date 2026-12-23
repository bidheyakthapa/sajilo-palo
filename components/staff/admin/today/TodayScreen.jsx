'use client';

import { useState } from 'react';
import { OpenDeskDialog } from '@/components/staff/admin/desks/OpenDeskDialog';
import { PageData } from '@/components/staff/admin/PageData';
import { DoctorsTable } from '@/components/staff/admin/today/DoctorsTable';
import { NumberTile } from '@/components/staff/admin/today/NumberTile';
import { ProblemBar } from '@/components/staff/admin/today/ProblemBar';
import { ConnectionNotice } from '@/components/ui/ConnectionNotice';
import { useLiveData } from '@/lib/api/useLiveData';
import { formatTime } from '@/lib/time/clock';

/** How the hospital is doing now: numbers, what needs attention, and the doctors. */
export function TodayScreen() {
  const loaded = useLiveData('/api/admin/today');
  const [opening, setOpening] = useState(null);

  return (
    <PageData loaded={loaded}>
      {(today) => (
        <div className="flex flex-col gap-5.5">
          <ConnectionNotice error={loaded.error} />
          <h1 className="text-heading font-bold">Today, {formatTime(today.now)}</h1>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <NumberTile value={today.patientCount} label="patients so far" />
            <NumberTile value={today.waitingCount} label="waiting now" />
            <NumberTile value={today.averageWait} unit="min" label="average wait for a doctor" />
            <NumberTile value={today.longestWait} unit="min" label="longest wait now" />
          </div>
          {today.problems.map((problem) => (
            <ProblemBar
              key={problem.title}
              problem={problem}
              onOpenDesk={() => setOpening(problem.desk)}
            />
          ))}
          <h2 className="text-subtitle font-bold">Doctors</h2>
          <DoctorsTable doctors={today.doctors} />
          {opening && (
            <OpenDeskDialog
              desk={opening}
              onSaved={loaded.refresh}
              onClose={() => setOpening(null)}
            />
          )}
        </div>
      )}
    </PageData>
  );
}
