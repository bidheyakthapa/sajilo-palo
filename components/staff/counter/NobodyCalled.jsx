import { Button } from '@/components/ui/Button';
import { useEnterKey } from '@/components/staff/counter/useEnterKey';
import { EmptyState } from '@/components/ui/ScreenStates';

/** A desk with no patient. The button also takes someone from another line, so it always shows. */
export function NobodyCalled({ waitingCount, isBusy, onCallNext }) {
  useEnterKey(onCallNext);

  return (
    <>
      <div className="my-auto">
        <EmptyState title={waitingCount === 0 ? 'No one is waiting' : `${waitingCount} waiting`}>
          {waitingCount === 0 && 'New patients show up here by themselves.'}
        </EmptyState>
      </div>
      <Button size="huge" keyHint="Enter" disabled={isBusy} onClick={onCallNext}>
        Call next
      </Button>
    </>
  );
}
