import { Printer } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { VisitTimes } from '@/components/patient/visits/VisitTimes';
import { Button } from '@/components/ui/Button';
import { useAction } from '@/lib/api/useAction';
import { formatTime } from '@/lib/time/clock';

/**
 * The right side of reception for someone whose report is ready: check them in now, or book
 * another time. Both are free and with the same doctor, as on the phone.
 */
export function ReturnVisitPanel({ report, onCheckedIn, onBooked, onCancel }) {
  const { run, isBusy } = useAction();
  const path = `/api/return-visits/${report.ticketId}`;

  // On a small screen the panel is far below the list. Where it is visible, nothing moves.
  const panel = useRef(null);
  useEffect(() => {
    // The braces matter. New browsers return a promise here, and React would call it as a clean-up.
    panel.current.scrollIntoView({ block: 'nearest' });
  }, []);

  function checkIn({ doctorId, firstTimeToday }) {
    const checkInPath = `/api/reception/return-visits/${report.ticketId}/check-in`;
    run(checkInPath, { doctorId }, (number) => onCheckedIn(number, firstTimeToday));
  }

  return (
    <section
      ref={panel}
      className="flex flex-col gap-4 lg:border-l lg:border-line lg:pl-11"
      aria-label="Return visit"
    >
      <h2 className="text-subtitle font-bold">{report.name}, report ready</h2>
      <button
        type="button"
        onClick={onCancel}
        className="min-h-12 self-start text-small font-medium underline underline-offset-5"
      >
        Add a new patient instead
      </button>
      <VisitTimes
        timesPath={`${path}/times`}
        savePath={path}
        action="Book"
        isAtReception
        onSuccess={(answer, { startsAt }) => onBooked(report, startsAt)}
        renderTop={(times) => (
          <CheckInNow times={times} isBusy={isBusy} onCheckIn={() => checkIn(times)} />
        )}
      />
    </section>
  );
}

/** Only while the doctor still has a free time today. `times` is null while they load. */
function CheckInNow({ times, isBusy, onCheckIn }) {
  // A button of the same size, so that nothing moves under the mouse.
  if (!times) return <Button disabled>Loading</Button>;
  if (!times.firstTimeToday) return null;
  return (
    <Button disabled={isBusy} onClick={onCheckIn}>
      <Printer aria-hidden="true" size={26} className="-mt-1.5 shrink-0" />
      Here now, check in for {formatTime(times.firstTimeToday)}
    </Button>
  );
}
