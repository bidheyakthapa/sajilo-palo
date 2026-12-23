'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import toast from 'react-hot-toast';
import { SignOutButton } from '@/components/auth/SignOutButton';
import { NextList } from '@/components/staff/counter/NextList';
import { NobodyCalled } from '@/components/staff/counter/NobodyCalled';
import { PatientBlock } from '@/components/staff/counter/PatientBlock';
import { PaymentWork } from '@/components/staff/counter/PaymentWork';
import { StaffHeader } from '@/components/staff/StaffHeader';
import { ConnectionNotice } from '@/components/ui/ConnectionNotice';
import { ErrorState, Loading } from '@/components/ui/ScreenStates';
import { useAction } from '@/lib/api/useAction';
import { useLiveData } from '@/lib/api/useLiveData';

/**
 * The part of the screen that is different for each kind of desk. `Work` is shown under the
 * number of the called patient, with their details and the buttons. It receives `current`,
 * `send(path, data, onSuccess)` and `isBusy`. `hint` is a small text under the list.
 */
const DESKS = {
  payment: {
    Work: PaymentWork,
    hint: 'Only the ticket has a set price here. For tests and medicine, just mark them as paid.',
  },
};

/** The screen of a payment window. The lab and the pharmacy use it too, with their own work. */
export function CounterScreen({ role, stationName }) {
  const router = useRouter();
  const { data, error, refresh } = useLiveData('/api/station/counter');
  const { run, isBusy } = useAction({ onError: refresh });
  const { Work, hint } = DESKS[role];

  // Their desk was freed, for example in another tab. They must choose one again.
  const hasNoDesk = error?.code === 'no_desk';
  useEffect(() => {
    if (!hasNoDesk) return;
    toast.error('Choose your desk first.', { id: 'no-desk' });
    router.replace('/staff');
  }, [hasNoDesk, router]);

  /** Sends a button press and then shows the new state. */
  function send(path, body, onSuccess) {
    run(path, body, (answer) => {
      onSuccess?.(answer);
      return refresh();
    });
  }

  function callNext() {
    send('/api/station/call-next', {}, ({ hasCalled }) => {
      if (!hasCalled) toast('No one is waiting.');
    });
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <StaffHeader title={data?.stationName ?? stationName}>
        <Link href="/staff" className="font-medium underline underline-offset-5">
          Change desk
        </Link>
        <SignOutButton />
      </StaffHeader>
      {data && <ConnectionNotice error={error} />}
      {!data && (error ? <ErrorState message={error.message} onRetry={refresh} /> : <Loading />)}
      {data && (
        <main className="grid grow gap-x-11 gap-y-10 px-6 pt-7.5 pb-8 lg:grid-cols-[1fr_300px] lg:px-10">
          {/* The key gives each patient a fresh screen, so nothing is left from the last one. */}
          <section key={data.current?.stopId} className="flex min-w-0 flex-col gap-6.5">
            {data.current ? (
              <>
                <PatientBlock patient={data.current} />
                <Work current={data.current} send={send} isBusy={isBusy} />
              </>
            ) : (
              <NobodyCalled waitingCount={data.next.length} isBusy={isBusy} onCallNext={callNext} />
            )}
          </section>
          <NextList people={data.next} hint={hint} />
        </main>
      )}
    </div>
  );
}
