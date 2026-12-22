import { Bell } from 'lucide-react';
import toast from 'react-hot-toast';
import { useEnterKey } from '@/components/staff/counter/useEnterKey';
import { Button } from '@/components/ui/Button';
import { firstName } from '@/lib/firstName';

/** A patient who was called and is walking to the room. */
export function CalledPatient({ patient, send, isBusy }) {
  const { stopId, name, isSlowToCome } = patient;
  const start = () => send('/api/station/start', { stopId });
  useEnterKey(start);

  function didNotCome() {
    send('/api/station/did-not-come', { stopId }, ({ hasCalled }) => {
      if (!hasCalled) toast('No one else is waiting.');
    });
  }

  return (
    <div className="flex grow flex-col justify-center gap-5.5 py-10">
      <p className="text-title font-bold">{firstName(name)} is on the way</p>
      <Button size="huge" keyHint="Enter" disabled={isBusy} onClick={start}>
        Start
      </Button>
      <div className="grid gap-3 sm:grid-cols-2 lg:max-w-md">
        <Button
          look="soft"
          size="medium"
          disabled={isBusy}
          onClick={() => send('/api/station/call-again', { stopId }, () => toast('Called again.'))}
        >
          <Bell aria-hidden="true" size={24} className="-mt-1.5" />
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
      </div>
    </div>
  );
}
