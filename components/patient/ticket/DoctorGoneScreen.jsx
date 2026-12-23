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
  const { doctorName, isReportReady, wasInLine } = ticket.choice;
  const { hasOtherDoctor, nextFreeTime, nextDoctorName } = ticket.choice;
  const day = nextFreeTime && `${formatDayAndDate(nextFreeTime)}, ${formatTime(nextFreeTime)}`;

  function seeOtherDoctor() {
    run(`/api/ticket/${ticket.id}/other-doctor`, {}, refresh);
  }

  function comeAnotherDay() {
    run(`/api/ticket/${ticket.id}/another-day`, { startsAt: nextFreeTime }, ({ goTo }) => {
      if (!goTo) {
        toast.success(`Booked for ${day}.`);
        router.push('/patient');
        return null;
      }
      // Their medicine waited for the doctor. This page shows where to pay for it.
      toast.success(`Booked for ${day}. Now go to ${goTo} for your medicine.`, {
        duration: 10_000,
      });
      return refresh();
    });
  }

  return (
    <>
      {isReportReady && <p className="mt-4 text-heading font-bold">Your report is ready.</p>}
      <p className="mt-4 text-title font-bold text-balance">{sayDoctorHasGone(ticket.choice)}</p>
      <p className="mt-3">
        {!isReportReady && 'You are not in a line now. '}
        {hasOtherDoctor && 'You can see another doctor today'}
        {hasOtherDoctor && (wasInLine ? ' and keep your place, or come ' : ', or come ')}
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
