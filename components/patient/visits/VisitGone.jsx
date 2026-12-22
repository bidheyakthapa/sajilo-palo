import { Button } from '@/components/ui/Button';
import { ErrorState } from '@/components/ui/ScreenStates';

/** For a visit that was cancelled or used, maybe on another phone. */
export function VisitGone({ message }) {
  return (
    <>
      <ErrorState message={message} />
      <Button href="/patient/visits" arrow>
        See your visits
      </Button>
    </>
  );
}
