import { Button } from '@/components/ui/Button';
import { useJustChanged } from '@/components/staff/useJustChanged';
import { useEnterKey } from '@/components/staff/useEnterKey';
import { EmptyState } from '@/components/ui/ScreenStates';

/** A desk with no patient. The button also takes someone from another line, so it always shows. */
export function NobodyCalled({ waitingCount, isBusy, onCallNext }) {
  // After "Did not come", a quick second press would call the same patient again.
  const isOff = useJustChanged('nobody') || isBusy;
  useEnterKey(onCallNext, isOff);

  return (
    <>
      <div className="my-auto">
        <EmptyState title={waitingCount === 0 ? 'No one is waiting' : `${waitingCount} waiting`}>
          {waitingCount === 0 && 'New patients show up here by themselves.'}
        </EmptyState>
      </div>
      <Button size="huge" keyHint="Enter" disabled={isOff} onClick={onCallNext}>
        Call next
      </Button>
    </>
  );
}
