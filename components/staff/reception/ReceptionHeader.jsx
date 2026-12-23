import { SignOutButton } from '@/components/auth/SignOutButton';
import { StaffHeader } from '@/components/staff/StaffHeader';
import { formatDayAndDate, formatTime } from '@/lib/time/clock';

/** The top of the reception screen. `now` is the server's time, or undefined before it loads. */
export function ReceptionHeader({ now }) {
  return (
    <StaffHeader title="Reception">
      <a
        href="/screen/check-in"
        target="_blank"
        className="font-medium underline underline-offset-5"
      >
        Check-in code
      </a>
      <SignOutButton />
      {now && `${formatDayAndDate(now)}, ${formatTime(now)}`}
    </StaffHeader>
  );
}
