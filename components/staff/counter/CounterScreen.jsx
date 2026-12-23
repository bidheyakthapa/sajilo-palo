'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import toast from 'react-hot-toast';
import { SignOutButton } from '@/components/auth/SignOutButton';
import { LabWork } from '@/components/staff/counter/LabWork';
import { NextList } from '@/components/staff/counter/NextList';
import { NobodyCalled } from '@/components/staff/counter/NobodyCalled';
import { PatientBlock } from '@/components/staff/counter/PatientBlock';
import { PaymentWork } from '@/components/staff/counter/PaymentWork';
import { PharmacyWork } from '@/components/staff/counter/PharmacyWork';
import { ReportList } from '@/components/staff/counter/ReportList';
import { useLostAnswer } from '@/components/staff/counter/useLostAnswer';
import { StaffHeader } from '@/components/staff/StaffHeader';
import { Button } from '@/components/ui/Button';
import { ConnectionNotice } from '@/components/ui/ConnectionNotice';
import { ErrorState, Loading } from '@/components/ui/ScreenStates';
import { useAction } from '@/lib/api/useAction';
import { useLiveData } from '@/lib/api/useLiveData';

/**
 * The part of the screen that is different for each kind of desk. `Work` is shown under the
 * number of the called patient, with their details and the buttons. It receives `current`,
 * `send(path, data, onSuccess)` and `isBusy`. `hint` is a small text under the list, and
 * `Extra` is another list below it.
 */
const DESKS = {
  payment: {
    Work: PaymentWork,
    hint: 'Only the ticket has a set price here. For tests and medicine, just mark them as paid.',
  },
  lab: { Work: LabWork, Extra: ReportList },
  pharmacy: { Work: PharmacyWork },
};

/** The screen of a payment window, lab desk or pharmacy counter. */
export function CounterScreen({ role, stationName }) {
  const router = useRouter();
  const { data, error, refresh } = useLiveData('/api/station/counter');
  const { run, isBusy } = useAction({ onError: refresh });
  const setLost = useLostAnswer(data?.current ?? null);
  const { Work, Extra, hint } = DESKS[role];

  // Their desk was freed, for example in another tab. They must choose one again.
  const hasNoDesk = error?.code === 'no_desk';
  useEffect(() => {
    if (!hasNoDesk) return;
    toast.error('Choose your desk first.', { id: 'no-desk' });
    router.replace('/staff');
  }, [hasNoDesk, router]);

  /** Sends a button press and then shows the new state. Returns the error if there was one. */
  async function send(path, body, onSuccess) {
    const before = data.current;
    setLost(null);
    const error = await run(path, body, (answer) => {
      onSuccess?.(answer);
      return refresh();
    });
    if (error?.code === 'no_answer') setLost({ before });
    return error;
  }

  function callNext() {
    send('/api/station/call-next', {}, ({ hasCalled }) => {
      if (!hasCalled) toast('No one is waiting.');
    });
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <StaffHeader title={data?.stationName ?? stationName}>
        <Button look="link" href="/staff">
          Change desk
        </Button>
        <SignOutButton />
      </StaffHeader>
      {data && <ConnectionNotice error={error} />}
      {!data && (error ? <ErrorState message={error.message} onRetry={refresh} /> : <Loading />)}
      {data && (
        <main className="grid grow gap-x-11 gap-y-10 px-6 pt-7.5 pb-8 lg:grid-cols-[1fr_300px] lg:px-10">
          {/* The key gives each patient a fresh screen, so nothing is left from the last one.
              On a big screen the buttons stay in view, however long the lists beside them are. */}
          <section
            key={data.current?.stopId}
            className="flex min-w-0 flex-col gap-6.5 lg:min-h-[calc(100dvh-138px)] lg:self-start"
          >
            {data.current ? (
              <>
                <PatientBlock patient={data.current} />
                <Work current={data.current} send={send} isBusy={isBusy} />
              </>
            ) : (
              <NobodyCalled waitingCount={data.next.length} isBusy={isBusy} onCallNext={callNext} />
            )}
          </section>
          <aside className="flex min-w-0 flex-col gap-8">
            <NextList people={data.next} hint={hint} isShort={Boolean(Extra)} />
            {Extra && <Extra />}
          </aside>
        </main>
      )}
    </div>
  );
}
