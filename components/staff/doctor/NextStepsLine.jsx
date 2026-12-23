import { firstName } from '@/lib/firstName';
import { formatDayAndDate, formatTime } from '@/lib/time/clock';
import { yearNote } from '@/lib/time/planAhead';

/** What Save will do, right above the button: the next place, and the return visit. */
export function NextStepsLine({ name, nextSteps, values, today, isFinding, isMoreBelow }) {
  const { comeBack, followUpAt } = values;
  const day = followUpAt && `${formatDayAndDate(followUpAt)}${yearNote(followUpAt, today)}`;
  return (
    <p role="status">
      {firstName(name)} {nextSteps === 'home' ? 'goes' : 'goes to'} <strong>{nextSteps}</strong>.{' '}
      {followUpAt && (
        <>
          Comes back <strong>{`${day}, ${formatTime(followUpAt)}`}</strong>
        </>
      )}
      {!followUpAt && comeBack !== 'none' && (
        <span className="text-muted">
          {isFinding ? 'Looking for a free time.' : 'No time for the next visit yet.'}
        </span>
      )}
      {isMoreBelow && (
        <span aria-hidden="true" className="float-right font-medium text-muted">
          “Come back in” is further down ↓
        </span>
      )}
    </p>
  );
}
