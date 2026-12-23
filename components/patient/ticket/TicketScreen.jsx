'use client';

import { DoctorGoneScreen } from '@/components/patient/ticket/DoctorGoneScreen';
import { NextPlaceScreen } from '@/components/patient/ticket/NextPlaceScreen';
import { NextStepsScreen } from '@/components/patient/ticket/NextStepsScreen';
import { PayScreen } from '@/components/patient/ticket/PayScreen';
import { ReportScreen } from '@/components/patient/ticket/ReportScreen';
import { TicketClosed } from '@/components/patient/ticket/TicketClosed';
import { TicketHeader } from '@/components/patient/ticket/TicketHeader';
import { WaitingScreen } from '@/components/patient/ticket/WaitingScreen';
import { PatientPage } from '@/components/patient/PatientPage';
import { SummaryScreen } from '@/components/patient/visit/SummaryScreen';
import { Button } from '@/components/ui/Button';
import { ConnectionNotice } from '@/components/ui/ConnectionNotice';
import { ErrorState, Loading } from '@/components/ui/ScreenStates';
import { useLiveData } from '@/lib/api/useLiveData';

/** What the phone shows. findScreenName picks one of these names. */
const SCREENS = {
  closed: TicketClosed,
  doctorGone: DoctorGoneScreen,
  payment: PayScreen,
  clinic: WaitingScreen,
  nextPlace: NextPlaceScreen,
};

/**
 * One ticket. It refreshes by itself, so the screen changes when the patient is sent on.
 * CallAlert shows "It is your turn" in front of it.
 */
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
  if (ticket.afterDoctor) {
    const Page = ticket.afterDoctor.steps ? NextStepsScreen : ReportScreen;
    return (
      <PatientPage>
        <ConnectionNotice error={error} />
        <Page ticket={ticket} />
      </PatientPage>
    );
  }

  const Screen = SCREENS[findScreenName(ticket)];
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col">
      <TicketHeader ticket={ticket} />
      <ConnectionNotice error={error} />
      <div className="flex grow flex-col px-6 pt-6 pb-5">
        <Screen ticket={ticket} refresh={refresh} />
      </div>
    </main>
  );
}

function findScreenName({ status, place, choice }) {
  if (status !== 'active') return 'closed';
  if (choice) return 'doctorGone';
  if (place?.kind === 'payment') return 'payment';
  const isWaitingForDoctor = place?.kind === 'clinic' && !place.isCalled && !place.isBeingSeen;
  return isWaitingForDoctor ? 'clinic' : 'nextPlace';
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
