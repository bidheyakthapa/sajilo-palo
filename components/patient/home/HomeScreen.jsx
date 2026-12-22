'use client';

import { SignOutButton } from '@/components/auth/SignOutButton';
import { ActionRow } from '@/components/patient/ActionRow';
import { ActiveTicket } from '@/components/patient/home/ActiveTicket';
import { ReportRow } from '@/components/patient/home/ReportRow';
import { TakeNumberTicket } from '@/components/patient/home/TakeNumberTicket';
import { UpcomingRows } from '@/components/patient/home/UpcomingRows';
import { PatientPage } from '@/components/patient/PatientPage';
import { PatientTabs } from '@/components/patient/PatientTabs';
import { ConnectionNotice } from '@/components/ui/ConnectionNotice';
import { ErrorState, Loading } from '@/components/ui/ScreenStates';
import { useLiveData } from '@/lib/api/useLiveData';

/** The home page of a patient. Someone who has a number sees it first. */
export function HomeScreen({ name }) {
  const { data: tickets, error, refresh } = useLiveData('/api/ticket');

  return (
    <PatientPage>
      <div className="flex min-h-11 items-center justify-between text-small font-medium">
        Sajilo Hospital
        <SignOutButton />
      </div>
      <h1 className="mt-2 mb-5.5 text-title font-bold text-balance">Namaste, {name}</h1>
      {tickets && <ConnectionNotice error={error} />}
      {tickets ? (
        <HomeContent tickets={tickets} />
      ) : error ? (
        <ErrorState message={error.message} onRetry={refresh} />
      ) : (
        <Loading />
      )}
      <a
        href="tel:102"
        className="mt-auto mb-1 border-t border-line pt-3.5 pb-3 leading-tight text-danger"
      >
        <strong>Emergency?</strong> Go to the emergency ward or call <strong>102</strong>
      </a>
      <PatientTabs />
    </PatientPage>
  );
}

function HomeContent({ tickets }) {
  const active = tickets.filter(({ status }) => status === 'active');
  const waitingForReport = tickets.filter(({ status }) => status === 'waiting_report');
  const hasTicket = active.length > 0;
  return (
    <>
      {hasTicket ? (
        <div className="flex flex-col gap-4">
          {active.map((ticket) => (
            <ActiveTicket key={ticket.id} ticket={ticket} />
          ))}
        </div>
      ) : (
        <TakeNumberTicket />
      )}
      <div className="mt-3.5 mb-6 *:first:border-t-0">
        {waitingForReport.map((ticket) => (
          <ReportRow key={ticket.id} ticket={ticket} />
        ))}
        {hasTicket && (
          <ActionRow
            title="Take another number"
            detail="For someone else, or another department"
            href="/patient/join"
          />
        )}
        <ActionRow title="Book a time" detail="Come on another day" href="/patient/booking" />
        <UpcomingRows />
      </div>
    </>
  );
}
