import { Button } from '@/components/ui/Button';

/** The way to the free times of the same doctor. That page books the visit. */
export function PickReturnTime({ ticketId }) {
  return (
    <Button href={`/patient/report/${ticketId}`} arrow>
      Pick a time
    </Button>
  );
}
