import { Fragment } from 'react';
import toast from 'react-hot-toast';
import { NobodyCalled } from '@/components/staff/counter/NobodyCalled';
import { CalledPatient } from '@/components/staff/doctor/CalledPatient';
import { DayOver } from '@/components/staff/doctor/DayOver';
import { PatientCard } from '@/components/staff/doctor/PatientCard';
import { VisitForm } from '@/components/staff/doctor/VisitForm';
import { EmptyState } from '@/components/ui/ScreenStates';

/** The left side of the doctor's screen: nobody, a called patient, or a visit. */
export function CurrentVisit(props) {
  const { screen, send, isBusy, draft, undoCount, isSending } = props;
  const { onSaved, onError, onOpenHistory } = props;
  const { current, line, status } = screen;

  function callNext() {
    send('/api/station/call-next', {}, ({ hasCalled }) => {
      if (!hasCalled) toast('No one is waiting.');
    });
  }

  if (!current && screen.isOnLeave) {
    return (
      <div className="my-auto">
        <EmptyState title="You are on leave today">
          Ask the admin to remove the leave first.
        </EmptyState>
      </div>
    );
  }
  if (!current && status === 'open' && screen.isDayOver) {
    return <DayOver screen={screen} isBusy={isBusy} onCallNext={callNext} />;
  }
  if (!current) {
    return status === 'open' ? (
      <NobodyCalled waitingCount={line.length} isBusy={isBusy} onCallNext={callNext} />
    ) : (
      <div className="my-auto">
        <EmptyState title="You are away">
          Press I am back to call patients. {line.length} waiting now.
        </EmptyState>
      </div>
    );
  }
  return (
    // The key gives each patient fresh buttons and a fresh form. Otherwise the keyboard focus
    // stays on "Did not come", and the next Enter is for a patient who was only just called.
    <Fragment key={current.stopId}>
      <PatientCard patient={current} onOpenHistory={() => onOpenHistory(current)} />
      {current.hasStarted ? (
        // After a save the form stays locked. Undo can come before the screen has moved on, and then
        // the same form would stay, locked for good.
        <VisitForm
          key={undoCount}
          screen={screen}
          draft={draft?.stopId === current.stopId ? draft : null}
          isSending={isSending}
          onSaved={onSaved}
          onError={onError}
        />
      ) : (
        <CalledPatient
          patient={current}
          callsOthers={status === 'open' && !screen.isPastHours}
          send={send}
          isBusy={isBusy}
        />
      )}
    </Fragment>
  );
}
