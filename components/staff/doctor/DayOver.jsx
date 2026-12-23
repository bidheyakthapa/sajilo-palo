import { describeDayOver } from '@/components/staff/doctor/describeDayOver';
import { useJustChanged } from '@/components/staff/useJustChanged';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/ScreenStates';

/**
 * The doctor's hours are over, and nobody waits in their own line. Enter does nothing here on
 * purpose. By habit it follows every Save, and it would take a patient out of another line.
 */
export function DayOver({ screen, isBusy, onCallNext }) {
  // The second click of a quick pair on Save must not call anyone either.
  const isOff = useJustChanged('day over') || isBusy;
  const { title, advice, reportNote } = describeDayOver(screen);

  return (
    <>
      <div className="my-auto">
        <EmptyState title={title}>
          <p>{advice}</p>
          {reportNote && <p className="mt-3">{reportNote}</p>}
        </EmptyState>
      </div>
      <Button size="huge" disabled={isOff} onClick={onCallNext}>
        Call next
      </Button>
    </>
  );
}
