import { Bell } from 'lucide-react';
import toast from 'react-hot-toast';
import { useEnterKey } from '@/components/staff/useEnterKey';
import { useJustChanged } from '@/components/staff/useJustChanged';
import { Button } from '@/components/ui/Button';
import { firstName } from '@/lib/firstName';

/** A patient who was called and is walking to the room. */
export function CalledPatient({ patient, callsOthers, send, isBusy }) {
  const { stopId, name, isSlowToCome } = patient;
  const start = () => send('/api/station/start', { stopId });
  // The second press of a quick pair on Save must not start the patient who was only just called.
  const isOff = useJustChanged(stopId) || isBusy;
  useEnterKey(start, isOff);

  function didNotCome() {
    send('/api/station/did-not-come', { stopId }, ({ hasCalled }) => {
      // On a break, or when the day is over, nobody is called, however many are waiting.
      if (!hasCalled && callsOthers) toast('No one else is waiting.');
    });
  }

  return (
    <div className="flex grow flex-col justify-center gap-5.5 py-10">
      <p className="text-title font-bold">{firstName(name)} is on the way</p>
      <Button size="huge" keyHint="Enter" disabled={isOff} onClick={start}>
        Start
      </Button>
      <div className="grid gap-3 sm:grid-cols-2 lg:max-w-md">
        <Button
          look="soft"
          size="medium"
          disabled={isOff}
          onClick={() => send('/api/station/call-again', { stopId }, () => toast('Called again.'))}
        >
          <Bell aria-hidden="true" size={24} className="-mt-1.5" />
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
      </div>
    </div>
  );
}
