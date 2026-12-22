import toast from 'react-hot-toast';
import { NobodyCalled } from '@/components/staff/counter/NobodyCalled';
import { CalledPatient } from '@/components/staff/doctor/CalledPatient';
import { PatientCard } from '@/components/staff/doctor/PatientCard';
import { VisitForm } from '@/components/staff/doctor/VisitForm';
import { EmptyState } from '@/components/ui/ScreenStates';

/** The left side of the doctor's screen: nobody, a called patient, or a visit. */
export function CurrentVisit(props) {
  const { screen, send, isBusy, draft, isSending, onSaved, onError, onOpenHistory } = props;
  const { current, line, status } = screen;

  function callNext() {
    send('/api/station/call-next', {}, ({ hasCalled }) => {
      if (!hasCalled) toast('No one is waiting.');
    });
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
    <>
      <PatientCard patient={current} onOpenHistory={() => onOpenHistory(current)} />
      {current.hasStarted ? (
        // The key gives each patient a fresh form, so nothing is left from the last one.
        <VisitForm
          key={current.stopId}
          screen={screen}
          draft={draft?.stopId === current.stopId ? draft : null}
          isSending={isSending}
          onSaved={onSaved}
          onError={onError}
        />
      ) : (
        <CalledPatient patient={current} isOpen={status === 'open'} send={send} isBusy={isBusy} />
      )}
    </>
  );
}
