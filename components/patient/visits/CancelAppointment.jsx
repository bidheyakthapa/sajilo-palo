import { useState } from 'react';
import toast from 'react-hot-toast';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { useAction } from '@/lib/api/useAction';
import { formatShortDate, formatTime } from '@/lib/time/clock';

/** The red link that gives a booked time back, after asking once. */
export function CancelAppointment({ appointment, onCancelled }) {
  const [isAsking, setIsAsking] = useState(false);
  const { run, isBusy } = useAction();
  const { startsAt, yearNote } = appointment;
  const when = `${formatShortDate(startsAt)}${yearNote}, ${formatTime(startsAt)}`;

  function cancel() {
    setIsAsking(false);
    run(`/api/appointments/${appointment.id}/cancel`, {}, () => {
      toast.success(`${when} is cancelled.`);
      onCancelled();
    });
  }

  return (
    <>
      <Button look="danger" disabled={isBusy} onClick={() => setIsAsking(true)}>
        Cancel this visit
      </Button>
      <ConfirmDialog
        open={isAsking}
        title="Cancel this visit?"
        safeLabel="Keep it"
        dangerLabel="Cancel this visit"
        onSafe={() => setIsAsking(false)}
        onDanger={cancel}
      >
        {appointment.patientName} will not come on {when}. Someone else can then take this time.
      </ConfirmDialog>
    </>
  );
}
