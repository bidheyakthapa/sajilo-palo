import { Button } from '@/components/ui/Button';
import { useJustChanged } from '@/components/staff/useJustChanged';
import { useEnterKey } from '@/components/staff/useEnterKey';
import { EmptyState } from '@/components/ui/ScreenStates';

/**
 * A desk or doctor with no patient. The button also takes someone from another line, so it always
 * shows. Only a doctor has hours that end.
 */
export function NobodyCalled({ waitingCount, isPastHours = false, isBusy, onCallNext }) {
  // After "Did not come", a quick second press would call the same patient again.
  const isOff = useJustChanged('nobody') || isBusy;
  useEnterKey(onCallNext, isOff);

  return (
    <>
      <div className="my-auto">
        <EmptyState title={describeLine(waitingCount, isPastHours)}>
          {waitingCount === 0 &&
            (isPastHours ? 'You can go home.' : 'New patients show up here by themselves.')}
        </EmptyState>
      </div>
      <Button size="huge" keyHint="Enter" disabled={isOff} onClick={onCallNext}>
        Call next
      </Button>
    </>
  );
}

function describeLine(waitingCount, isPastHours) {
  if (waitingCount > 0) return `${waitingCount} waiting`;
  return isPastHours ? 'Your hours are over, and your line is empty.' : 'No one is waiting';
}
