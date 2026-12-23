'use client';

import { useEffect, useRef, useState } from 'react';
import { BreakButtons } from '@/components/staff/doctor/BreakButtons';
import { CurrentVisit } from '@/components/staff/doctor/CurrentVisit';
import { HistoryDialog } from '@/components/staff/doctor/HistoryDialog';
import { PeopleLists } from '@/components/staff/doctor/PeopleLists';
import { forgetNotes } from '@/components/staff/doctor/savedNotes';
import { UndoBar } from '@/components/staff/doctor/UndoBar';
import { useUndo } from '@/components/staff/doctor/useUndo';
import { StaffHeader } from '@/components/staff/StaffHeader';
import { ConnectionNotice } from '@/components/ui/ConnectionNotice';
import { ErrorState, Loading } from '@/components/ui/ScreenStates';
import { useAction } from '@/lib/api/useAction';
import { useLiveData } from '@/lib/api/useLiveData';

/** The doctor's one screen: the patient on the left, and the line on the right. */
export function DoctorScreen() {
  const { data, error, refresh } = useLiveData('/api/station/doctor');
  const { run, isBusy } = useAction({ onError: refresh });
  const { saved, draft, undoCount, rememberSave, undo } = useUndo({ run, refresh });
  const leftSide = useRef(null);
  const [sendingStopId, setSendingStopId] = useState(null); // whose form asks for a department
  const [openedPatient, setOpenedPatient] = useState(null); // whose earlier visits are open

  // A visit can also end in another tab, or by "Did not come". Its notes must not stay behind.
  const hasLoaded = data !== undefined;
  const openStopId = data?.current?.stopId;
  useEffect(() => {
    if (hasLoaded) forgetNotes(openStopId);
  }, [hasLoaded, openStopId]);

  /** Sends a button press and then shows the new state. */
  function send(path, body = {}, onSuccess) {
    run(path, body, (answer) => {
      onSuccess?.(answer);
      return refresh();
    });
  }

  if (!data) {
    return error ? <ErrorState message={error.message} onRetry={refresh} /> : <Loading />;
  }
  const { current } = data;
  // Once the next visit has started, nothing can be taken back, and the bar would cover Save.
  const canUndo = saved && !(current?.hasStarted && current.stopId !== saved.stopId);
  return (
    <div className="flex min-h-dvh flex-col">
      <StaffHeader title={data.roomName ?? 'No room today'} subtitle={data.doctorName}>
        <BreakButtons screen={data} send={send} isBusy={isBusy} />
      </StaffHeader>
      <ConnectionNotice error={error} />
      <main className="grid grow gap-x-11 gap-y-10 px-6 pt-7.5 pb-8 laptop:pt-4 laptop:pb-0 low:pt-2 lg:grid-cols-[1fr_280px] lg:px-10">
        <section
          ref={leftSide}
          aria-label="Patient"
          className="flex min-w-0 flex-col gap-4.5 outline-none laptop:gap-3 low:gap-2"
        >
          <CurrentVisit
            screen={data}
            send={send}
            isBusy={isBusy}
            draft={draft}
            undoCount={undoCount}
            isSending={sendingStopId !== null && sendingStopId === current?.stopId}
            onSaved={rememberSave}
            onError={refresh}
            onOpenHistory={setOpenedPatient}
          />
          {canUndo && (
            <UndoBar nextFocus={leftSide} text={saved.text} isBusy={isBusy} onUndo={undo} />
          )}
        </section>
        <PeopleLists
          screen={data}
          onOpenHistory={setOpenedPatient}
          onSendAway={() => setSendingStopId(current.stopId)}
        />
      </main>
      {openedPatient && (
        <HistoryDialog patient={openedPatient} onClose={() => setOpenedPatient(null)} />
      )}
    </div>
  );
}
