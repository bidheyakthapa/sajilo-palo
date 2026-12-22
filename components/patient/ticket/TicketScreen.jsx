'use client';

import { NextPlaceScreen } from '@/components/patient/ticket/NextPlaceScreen';
import { NextStepsScreen } from '@/components/patient/ticket/NextStepsScreen';
import { PayScreen } from '@/components/patient/ticket/PayScreen';
import { ReportScreen } from '@/components/patient/ticket/ReportScreen';
import { TicketClosed } from '@/components/patient/ticket/TicketClosed';
import { TicketHeader } from '@/components/patient/ticket/TicketHeader';
import { PatientPage } from '@/components/patient/PatientPage';
import { SummaryScreen } from '@/components/patient/visit/SummaryScreen';
import { Button } from '@/components/ui/Button';
import { ConnectionNotice } from '@/components/ui/ConnectionNotice';
import { EmptyState, ErrorState, Loading } from '@/components/ui/ScreenStates';
import { useLiveData } from '@/lib/api/useLiveData';

/** What the phone shows at each kind of place. Any other place uses NextPlaceScreen. */
const SCREENS = {
  payment: PayScreen,
};

/** One ticket. It refreshes by itself, so the screen changes when the patient is sent on. */
export function TicketScreen({ id }) {
  const { data: ticket, error, refresh } = useLiveData(`/api/ticket/${id}`);
  if (!ticket) {
    return (
      <main className="mx-auto max-w-md px-6">
        {error ? <TicketError error={error} onRetry={refresh} /> : <Loading />}
      </main>
    );
  }

  if (ticket.status === 'done') return <SummaryScreen id={ticket.id} />;
  if (ticket.isBeingSaved || ticket.afterDoctor) {
    return (
      <PatientPage>
        <ConnectionNotice error={error} />
        <AfterDoctor ticket={ticket} />
      </PatientPage>
    );
  }

  const Screen = SCREENS[ticket.place?.kind] ?? NextPlaceScreen;
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col">
      <TicketHeader ticket={ticket} />
      <ConnectionNotice error={error} />
      <div className="flex grow flex-col px-6 pt-6 pb-5">
        {ticket.status === 'active' ? <Screen ticket={ticket} /> : <TicketClosed ticket={ticket} />}
      </div>
    </main>
  );
}

/** After the doctor: first a few seconds in which the visit is saved, then the way home. */
function AfterDoctor({ ticket }) {
  if (ticket.isBeingSaved) {
    return <EmptyState title="Your doctor is saving the visit">One moment, please.</EmptyState>;
  }
  return ticket.afterDoctor.steps ? (
    <NextStepsScreen ticket={ticket} />
  ) : (
    <ReportScreen ticket={ticket} />
  );
}

function TicketError({ error, onRetry }) {
  // Trying again cannot help when there is no such ticket.
  const isMissing = error.code === 'not_found';
  return (
    <>
      <ErrorState message={error.message} onRetry={isMissing ? undefined : onRetry} />
      <Button href="/patient" arrow>
        Go to the home page
      </Button>
    </>
  );
}
