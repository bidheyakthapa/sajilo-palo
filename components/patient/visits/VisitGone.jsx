import { Button } from '@/components/ui/Button';
import { ErrorState } from '@/components/ui/ScreenStates';

/** For a visit that was cancelled or used, maybe on another phone. Reception has its own list. */
export function VisitGone({ message, isAtReception }) {
  return (
    <>
      <ErrorState message={message} />
      {!isAtReception && (
        <Button href="/patient/visits" arrow>
          See your visits
        </Button>
      )}
    </>
  );
}
