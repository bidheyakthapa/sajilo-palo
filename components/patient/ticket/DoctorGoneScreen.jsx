import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { Button } from '@/components/ui/Button';
import { useAction } from '@/lib/api/useAction';
import { formatDayAndDate, formatTime } from '@/lib/time/clock';

/** For someone who needs their own doctor, who has gone home. The patient decides, never the system. */
export function DoctorGoneScreen({ ticket, refresh }) {
  const router = useRouter();
  const { run, isBusy } = useAction({ onError: refresh });
  const { doctorName, nextFreeTime } = ticket.choice;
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
      <p className="mt-4 text-title font-bold text-balance">{doctorName} has gone home</p>
      <p className="mt-3">
        You are not in a line now. You can see another doctor today and keep your place, or come
        back to {doctorName} on another day.
      </p>
      <div className="mt-auto flex flex-col gap-3.5 pt-8">
        <Button arrow disabled={isBusy} onClick={seeOtherDoctor}>
          See another doctor today
        </Button>
        {day && (
          <Button look="soft" arrow disabled={isBusy} onClick={comeAnotherDay}>
            Come on {day}
          </Button>
        )}
      </div>
    </>
  );
}
