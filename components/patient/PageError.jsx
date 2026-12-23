import { Button } from '@/components/ui/Button';
import { ErrorState } from '@/components/ui/ScreenStates';
import { canTryAgain } from '@/lib/api/canTryAgain';

/**
 * A page of a patient that could not load. There is always a way out. "Try again" shows only
 * when it can help, and not for an old link or for something that belongs to someone else.
 */
export function PageError({ error, onRetry }) {
  return (
    <>
      <ErrorState message={error.message} onRetry={canTryAgain(error) ? onRetry : undefined} />
      <Button href="/patient" arrow>
        Go to the home page
      </Button>
    </>
  );
}
