import { Clock, Coffee } from 'lucide-react';
import { useState } from 'react';
import { SignOutButton } from '@/components/auth/SignOutButton';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { BREAKS } from '@/lib/breaks';

/** The top right of the doctor's screen: a pause, a break, going home, and coming back. */
export function BreakButtons({ screen, send, isBusy }) {
  const { status, statusText, isOnLeave, pauseMinutes } = screen;
  const [isChoosing, setIsChoosing] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);

  function goAway(path, body) {
    setIsChoosing(false);
    setIsLeaving(false);
    send(path, body);
  }

  // Nobody waits for a doctor on leave, so there is nothing to pause or to come back to.
  if (isOnLeave) {
    return (
      <>
        <p className="font-semibold">On leave today</p>
        <SignOutButton />
      </>
    );
  }
  if (status !== 'open') {
    return (
      <>
        <p className="font-semibold">
          <span className="inline-block first-letter:uppercase">{statusText}</span>. Patients can
          see this.
        </p>
        <BarButton dark disabled={isBusy} onClick={() => send('/api/station/back')}>
          I am back
        </BarButton>
        <SignOutButton />
      </>
    );
  }
  if (!isChoosing) {
    return (
      <>
        <BarButton icon={Clock} disabled={isBusy} onClick={() => goAway('/api/station/pause')}>
          Pause {pauseMinutes} min
        </BarButton>
        <BarButton icon={Coffee} disabled={isBusy} onClick={() => setIsChoosing(true)}>
          Take a break
        </BarButton>
        <SignOutButton />
      </>
    );
  }
  return (
    <>
      {Object.entries(BREAKS).map(([kind, { label, minutes }]) => (
        <BarButton
          key={kind}
          disabled={isBusy}
          onClick={() => goAway('/api/station/break', { kind })}
        >
          {label}, {minutes} min
        </BarButton>
      ))}
      <BarButton disabled={isBusy} onClick={() => setIsLeaving(true)}>
        Leave for today
      </BarButton>
      <BarButton onClick={() => setIsChoosing(false)}>Cancel</BarButton>
      <ConfirmDialog
        open={isLeaving}
        title="Leave for today?"
        safeLabel="Stay"
        dangerLabel="Leave for today"
        onSafe={() => setIsLeaving(false)}
        onDanger={() => goAway('/api/station/leave')}
      >
        {describeLeaving(screen)}
      </ConfirmDialog>
    </>
  );
}

/** What happens to the line when this doctor goes home. */
function describeLeaving({ hasOtherDoctor, line }) {
  if (hasOtherDoctor) {
    return 'Your walk-ins move to other doctors. Follow-ups choose another doctor or another day.';
  }
  if (line.length === 0) return 'No other doctor is here. Nobody is waiting now.';
  const patients = line.length === 1 ? '1 patient is' : `${line.length} patients are`;
  return `No other doctor is here. ${patients} asked to come on another day.`;
}

function BarButton({ icon: Icon, dark, children, ...buttonProps }) {
  const colours = dark
    ? 'border-ink bg-ink text-white'
    : 'border-field-edge bg-white hover:border-brand';
  return (
    <button
      type="button"
      {...buttonProps}
      className={`flex min-h-12 items-center gap-3 rounded-md border px-4.5 text-label font-semibold ${colours}`}
    >
      {Icon && <Icon aria-hidden="true" size={22} />}
      <span className="pt-1">{children}</span>
    </button>
  );
}
