'use client';

import { useState } from 'react';
import { DoctorGoneScreen } from '@/components/patient/ticket/DoctorGoneScreen';
import { NextPlaceScreen } from '@/components/patient/ticket/NextPlaceScreen';
import { PayScreen } from '@/components/patient/ticket/PayScreen';
import { TicketClosed } from '@/components/patient/ticket/TicketClosed';
import { TicketHeader } from '@/components/patient/ticket/TicketHeader';
import { TurnScreen } from '@/components/patient/ticket/TurnScreen';
import { useBell } from '@/components/patient/ticket/useBell';
import { WaitingScreen } from '@/components/patient/ticket/WaitingScreen';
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

/** One ticket. It refreshes by itself, so the screen changes when the patient is sent on. */
export function TicketScreen({ id }) {
  const { data: ticket, error, refresh } = useLiveData(`/api/ticket/${id}`);
  const [answeredCall, setAnsweredCall] = useState(null); // the time of the call they answered
  const isTurn = isCalledNow(ticket?.place, answeredCall);
  const bell = useBell(isTurn);

  if (!ticket) {
    return (
      <main className="mx-auto max-w-md px-6">
        {error ? <TicketError error={error} onRetry={refresh} /> : <Loading />}
      </main>
    );
  }
  if (isTurn) {
    const answer = () => setAnsweredCall(ticket.place.calledAt);
    return <TurnScreen ticket={ticket} error={error} onComing={answer} refresh={refresh} />;
  }

  const Screen = SCREENS[findScreenName(ticket)];
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col">
      <TicketHeader ticket={ticket} />
      <ConnectionNotice error={error} />
      <div className="flex grow flex-col px-6 pt-6 pb-5">
        <Screen ticket={ticket} bell={bell} refresh={refresh} />
      </div>
    </main>
  );
}

/** A second call has a new time, so the big page shows again. At a window they stand there already. */
function isCalledNow(place, answeredCall) {
  return Boolean(place?.isCalled) && place.kind !== 'payment' && place.calledAt !== answeredCall;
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
