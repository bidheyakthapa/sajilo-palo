import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { BellButton } from '@/components/patient/call/BellButton';
import { CancelVisit } from '@/components/patient/ticket/CancelVisit';
import { Button } from '@/components/ui/Button';
import { useAction } from '@/lib/api/useAction';
import { useLiveData } from '@/lib/api/useLiveData';
import { sayDoctorHasGone } from '@/lib/sayDoctorHasGone';
import { formatDayAndDate, formatTime } from '@/lib/time/clock';

/** For someone whose doctor has gone home. The patient decides, never the system. */
export function DoctorGoneScreen({ ticket, refresh }) {
  const router = useRouter();
  const { run, isBusy } = useAction({ onError: refresh });
  // The home page shows this list. Without a refresh it would still ask them to choose.
  const { refresh: refreshHome } = useLiveData('/api/ticket');
  const { doctorName, isReportReady, isWaiting } = ticket.choice;
  const { hasOtherDoctor, nextFreeTime, nextDoctorName } = ticket.choice;
  const day = nextFreeTime && `${formatDayAndDate(nextFreeTime)}, ${formatTime(nextFreeTime)}`;

  function seeOtherDoctor() {
    run(`/api/ticket/${ticket.id}/other-doctor`, {}, refresh);
  }

  function comeAnotherDay() {
    run(`/api/ticket/${ticket.id}/another-day`, { startsAt: nextFreeTime }, async ({ goTo }) => {
      await refreshHome();
      if (!goTo) {
        toast.success(`Booked for ${day}.`);
        router.push('/patient');
        return;
      }
      // Their medicine waited for the doctor. This page shows where to pay for it.
      toast.success(`Booked for ${day}. Now go to ${goTo} for your medicine.`);
      await refresh();
    });
  }

  return (
    <>
      {isReportReady && <p className="mt-4 text-heading font-bold">Your report is ready.</p>}
      <p className="mt-4 text-title font-bold text-balance">{sayDoctorHasGone(ticket.choice)}</p>
      <p className="mt-3">{describeChoice(ticket.choice, day)}</p>
      {nextDoctorName && (
        <p className="mt-3">
          {doctorName} has no free time in the next weeks, so on another day you see{' '}
          <strong>{nextDoctorName}</strong>.
        </p>
      )}
      {!day && !hasOtherDoctor && <p className="mt-3">Please ask at reception.</p>}
      {isWaiting && (
        <div className="mt-5">
          <BellButton />
        </div>
      )}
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
        {isWaiting && <CancelVisit ticket={ticket} label="Leave the line" />}
      </div>
    </>
  );
}

/** What they can do now. Only someone who was in a line has a place to keep. */
function describeChoice(choice, day) {
  const { doctorName, nextDoctorName, hasOtherDoctor, isReportReady, wasInLine } = choice;
  if (choice.isWaiting) {
    const wait = 'wait in case a doctor comes. You keep your place.';
    return day ? `You can come on another day, free, or ${wait}` : `You can ${wait}`;
  }
  const intro = isReportReady ? '' : 'You are not in a line now. ';
  const isOwnDoctor = doctorName && !nextDoctorName;
  const where = isOwnDoctor ? `back to ${doctorName} on another day` : 'on another day';
  if (!hasOtherDoctor) return `${intro}Please come ${where}. That visit is free.`;
  const place = wasInLine ? ' and keep your place' : '';
  return `${intro}You can see another doctor today${place}, or come ${where}. That visit is free.`;
}
