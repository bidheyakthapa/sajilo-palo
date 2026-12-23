import toast from 'react-hot-toast';
import { Button } from '@/components/ui/Button';
import { useAction } from '@/lib/api/useAction';
import { useLiveData } from '@/lib/api/useLiveData';
import { sayDoctorHasGone } from '@/lib/sayDoctorHasGone';
import { formatDayAndDate, formatTime } from '@/lib/time/clock';

/**
 * Patients whose own doctor has gone home. Those with a phone can choose there. Reception asks
 * the others. With nobody to ask, it shows nothing.
 */
export function DoctorGoneList() {
  const { data: people, refresh } = useLiveData('/api/reception/choices');
  const { run, isBusy } = useAction({ onError: refresh });
  if (!people || people.length === 0) return null;

  function seeOtherDoctor({ ticketId }) {
    run(`/api/ticket/${ticketId}/other-doctor`, {}, ({ code, goTo }) => {
      toast.success(`Send ${code} to ${goTo}.`);
      refresh();
    });
  }

  function comeAnotherDay({ ticketId, code, nextFreeTime }) {
    run(`/api/ticket/${ticketId}/another-day`, { startsAt: nextFreeTime }, ({ next }) => {
      toast.success(`${code} is booked for ${describeTime(nextFreeTime)}. ${next ?? ''}`);
      refresh();
    });
  }

  return (
    <section>
      <h2 className="mb-2.5 text-subtitle font-bold">Their doctor has gone home</h2>
      <ul className="divide-y divide-line border-t-3 border-ink">
        {people.map((person) => (
          <li key={person.ticketId} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
            <span className="min-w-15.5 text-code font-extrabold">{person.code}</span>
            <span className="grow basis-50 leading-tight">
              <span className="block font-semibold">{person.patientName}</span>
              <span className="block text-small text-muted">
                {sayDoctorHasGone(person)}.{' '}
                {person.isWaiting
                  ? 'Ask if they want another day, or to wait in case a doctor comes'
                  : 'Ask what they want'}
              </span>
            </span>
            <div className="flex flex-wrap gap-2">
              {person.hasOtherDoctor && (
                <div>
                  <Button
                    look="soft"
                    size="small"
                    disabled={isBusy}
                    onClick={() => seeOtherDoctor(person)}
                  >
                    Another doctor today
                  </Button>
                </div>
              )}
              {person.nextFreeTime && (
                <div>
                  <Button
                    look="soft"
                    size="small"
                    disabled={isBusy}
                    onClick={() => comeAnotherDay(person)}
                  >
                    {person.nextDoctorName && `${person.nextDoctorName}, `}
                    {describeTime(person.nextFreeTime)}
                  </Button>
                </div>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function describeTime(time) {
  return `${formatDayAndDate(time)}, ${formatTime(time)}`;
}
