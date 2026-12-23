import toast from 'react-hot-toast';
import { useJustChanged } from '@/components/staff/useJustChanged';
import { Button } from '@/components/ui/Button';
import { useEnterKey } from '@/components/staff/useEnterKey';

/**
 * The buttons at the bottom of every desk. `finishLabel` and `onFinish` are for the big one.
 * `moreButtons` is a list of { label, onClick } for a desk that needs others.
 * All of them are off for a second after a new patient appears, and when the warning at a payment
 * window comes or goes. That moves the buttons, so a press could hit the wrong one.
 */
export function CallButtons({ current, send, isBusy, finishLabel, onFinish, moreButtons = [] }) {
  const { stopId, isSlowToCome, noDoctorLeft } = current;
  const isOff = useJustChanged(`${stopId} ${noDoctorLeft}`) || isBusy;
  useEnterKey(onFinish, isOff);

  function didNotCome() {
    send('/api/station/did-not-come', { stopId }, ({ hasCalled }) => {
      if (!hasCalled) toast('No one else is waiting.');
    });
  }

  return (
    <div className="mt-auto flex flex-col gap-3">
      <Button size="huge" keyHint="Enter" disabled={isOff} onClick={onFinish}>
        {finishLabel}
      </Button>
      <div className="grid auto-cols-fr gap-3 sm:grid-flow-col">
        <Button
          look="soft"
          size="medium"
          disabled={isOff}
          onClick={() => send('/api/station/call-again', { stopId })}
        >
          Call again
        </Button>
        <Button
          look={isSlowToCome ? 'marked' : 'soft'}
          size="medium"
          disabled={isOff}
          onClick={didNotCome}
        >
          Did not come
        </Button>
        {moreButtons.map(({ label, onClick }) => (
          <Button key={label} look="soft" size="medium" disabled={isOff} onClick={onClick}>
            {label}
          </Button>
        ))}
      </div>
    </div>
  );
}
