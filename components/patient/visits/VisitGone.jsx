import { Button } from '@/components/ui/Button';
import { ErrorState } from '@/components/ui/ScreenStates';

/** For a visit that was cancelled or used, maybe on another phone. Reception needs no `href`. */
export function VisitGone({ message, href }) {
  return (
    <>
      <ErrorState message={message} />
      {href && (
        <Button href={href} arrow>
          See your visits
        </Button>
      )}
    </>
  );
}
