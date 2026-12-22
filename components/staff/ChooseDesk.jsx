import { ChevronLeft } from 'lucide-react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { ChoiceGrid } from '@/components/staff/ChoiceGrid';
import { ChoiceTile } from '@/components/staff/ChoiceTile';
import { EmptyState, ErrorState, Loading } from '@/components/ui/ScreenStates';
import { sendJson } from '@/lib/api/request';
import { useLiveData } from '@/lib/api/useLiveData';
import { useLock } from '@/lib/api/useLock';

/** Shows the desks of one place. A desk where someone else sits cannot be chosen. */
export function ChooseDesk({ place, onBack }) {
  const router = useRouter();
  const { lock, unlock } = useLock();
  const { data: desks, error, isLoading, refresh } = useLiveData('/api/auth/desks');

  async function claim(desk) {
    if (!lock()) return;
    toast.dismiss(); // the message about another desk is no longer true
    try {
      await sendJson('POST', '/api/auth/desks', { stationId: desk.id });
      router.push(place.path);
    } catch (problem) {
      toast.error(problem.message);
      refresh();
      unlock();
    }
  }

  return (
    <ChoiceGrid title="Which desk are you at?" top={<BackButton onClick={onBack} />} below={place.label}>
      <div className="col-span-full">
        {isLoading && <Loading />}
        {error && !desks && <ErrorState message={error.message} onRetry={refresh} />}
        {desks?.length === 0 && <EmptyState title="There are no desks here yet" />}
      </div>
      {desks?.map((desk) => (
        <ChoiceTile
          key={desk.id}
          note={noteFor(desk)}
          faded={desk.isTaken}
          onClick={() => claim(desk)}
        >
          {desk.name}
        </ChoiceTile>
      ))}
    </ChoiceGrid>
  );
}

function noteFor({ isTaken, isYours, staffName }) {
  if (isTaken) return `${staffName} is here`;
  return isYours ? 'You are here' : 'Free';
}

function BackButton({ onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="mb-2 -ml-2 flex min-h-12 items-center gap-1 text-small font-medium"
    >
      <ChevronLeft aria-hidden="true" size={30} className="-mt-1" />
      Back
    </button>
  );
}
