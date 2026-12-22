import toast from 'react-hot-toast';
import { Button } from '@/components/ui/Button';
import { useEnterKey } from '@/components/staff/counter/useEnterKey';

/**
 * The buttons at the bottom of every desk. `finishLabel` and `onFinish` are for the big one.
 * `moreButtons` is a list of { label, onClick } for a desk that needs others.
 */
export function CallButtons({ current, send, isBusy, finishLabel, onFinish, moreButtons = [] }) {
  const { stopId, isSlowToCome } = current;
  useEnterKey(onFinish);

  function didNotCome() {
    send('/api/station/did-not-come', { stopId }, ({ hasCalled }) => {
      if (!hasCalled) toast('No one else is waiting.');
    });
  }

  return (
    <div className="mt-auto flex flex-col gap-3">
      <Button size="huge" keyHint="Enter" disabled={isBusy} onClick={onFinish}>
        {finishLabel}
      </Button>
      <div className="grid auto-cols-fr gap-3 sm:grid-flow-col">
        <Button
          look="soft"
          size="medium"
          disabled={isBusy}
          onClick={() => send('/api/station/call-again', { stopId })}
        >
          Call again
        </Button>
        <Button
          look={isSlowToCome ? 'marked' : 'soft'}
          size="medium"
          disabled={isBusy}
          onClick={didNotCome}
        >
          Did not come
        </Button>
        {moreButtons.map(({ label, onClick }) => (
          <Button key={label} look="soft" size="medium" disabled={isBusy} onClick={onClick}>
            {label}
          </Button>
        ))}
      </div>
    </div>
  );
}
