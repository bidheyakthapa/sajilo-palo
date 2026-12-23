import { Button } from '@/components/ui/Button';
import { ErrorState } from '@/components/ui/ScreenStates';
import { canTryAgain } from '@/lib/api/canTryAgain';

/**
 * A page of a patient that could not load. An old link, or something that belongs to someone
 * else, gets a way out, because trying again cannot help there.
 */
export function PageError({ error, onRetry }) {
  if (canTryAgain(error)) return <ErrorState message={error.message} onRetry={onRetry} />;
  return (
    <>
      <ErrorState message={error.message} />
      <Button href="/patient" arrow>
        Go to the home page
      </Button>
    </>
  );
}
