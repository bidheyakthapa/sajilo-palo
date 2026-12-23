import { useRouter } from 'next/navigation';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { useAction } from '@/lib/api/useAction';

/** The red link that gives the number back, after asking once. */
export function CancelVisit({ ticket, label = 'Cancel this visit' }) {
  const router = useRouter();
  const [isAsking, setIsAsking] = useState(false);
  const { run, isBusy } = useAction();

  function cancel() {
    setIsAsking(false);
    run(`/api/ticket/${ticket.id}/cancel`, {}, () => {
      toast.success(`${ticket.code} is cancelled.`);
      router.push('/patient');
    });
  }

  return (
    <>
      <Button look="danger" size="medium" disabled={isBusy} onClick={() => setIsAsking(true)}>
        {label}
      </Button>
      <ConfirmDialog
        open={isAsking}
        title={`Give ${ticket.code} back?`}
        safeLabel="Keep my number"
        dangerLabel={label}
        onSafe={() => setIsAsking(false)}
        onDanger={cancel}
      >
        You lose your place in the line.
      </ConfirmDialog>
    </>
  );
}
