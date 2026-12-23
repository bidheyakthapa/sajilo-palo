import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { Button } from '@/components/ui/Button';
import { useAction } from '@/lib/api/useAction';
import { sayDoctorHasGone } from '@/lib/sayDoctorHasGone';
import { formatDayAndDate, formatTime } from '@/lib/time/clock';

/** For someone whose doctor has gone home. The patient decides, never the system. */
export function DoctorGoneScreen({ ticket, refresh }) {
  const router = useRouter();
  const { run, isBusy } = useAction({ onError: refresh });
  const { doctorName, hasOtherDoctor, nextFreeTime, nextDoctorName } = ticket.choice;
  const day = nextFreeTime && `${formatDayAndDate(nextFreeTime)}, ${formatTime(nextFreeTime)}`;

  function seeOtherDoctor() {
    run(`/api/ticket/${ticket.id}/other-doctor`, {}, refresh);
  }

  function comeAnotherDay() {
    run(`/api/ticket/${ticket.id}/another-day`, { startsAt: nextFreeTime }, () => {
      toast.success(`Booked for ${day}.`);
      router.push('/patient');
    });
  }

  return (
    <>
      <p className="mt-4 text-title font-bold text-balance">{sayDoctorHasGone(ticket.choice)}</p>
      <p className="mt-3">
        You are not in a line now.{' '}
        {hasOtherDoctor && 'You can see another doctor today and keep your place, or come '}
        {!hasOtherDoctor && 'Please come '}
        {doctorName && !nextDoctorName && `back to ${doctorName} `}on another day. That visit is
        free.
      </p>
      {nextDoctorName && (
        <p className="mt-3">
          {doctorName} has no free time in the next weeks, so on another day you see{' '}
          <strong>{nextDoctorName}</strong>.
        </p>
      )}
      {!day && !hasOtherDoctor && <p className="mt-3">Please ask at reception.</p>}
      <div className="mt-auto flex flex-col gap-3.5 pt-8">
        {hasOtherDoctor && (
          <Button arrow disabled={isBusy} onClick={seeOtherDoctor}>
            See another doctor today
          </Button>
        )}
        {day && (
          <Button
            look={hasOtherDoctor ? 'soft' : undefined}
            arrow
            disabled={isBusy}
            onClick={comeAnotherDay}
          >
            Come on {day}
          </Button>
        )}
      </div>
    </>
  );
}
