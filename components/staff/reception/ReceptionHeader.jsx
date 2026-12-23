import { SignOutButton } from '@/components/auth/SignOutButton';
import { StaffHeader } from '@/components/staff/StaffHeader';
import { Button } from '@/components/ui/Button';
import { formatDayAndDate, formatTime } from '@/lib/time/clock';

/** The top of the reception screen. `now` is the server's time, or undefined before it loads. */
export function ReceptionHeader({ now }) {
  return (
    <StaffHeader title="Reception">
      <Button look="link" href="/screen/check-in" target="_blank">
        Check-in code
      </Button>
      <SignOutButton />
      {now && `${formatDayAndDate(now)}, ${formatTime(now)}`}
    </StaffHeader>
  );
}
