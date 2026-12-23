'use client';

import { RoomColumn } from '@/components/screen/RoomColumn';
import { ConnectionNotice } from '@/components/ui/ConnectionNotice';
import { EmptyState, ErrorState, Loading } from '@/components/ui/ScreenStates';
import { useLiveData } from '@/lib/api/useLiveData';
import { formatTime } from '@/lib/time/clock';

const CLINIC = {
  callText: 'Go in now',
  whoMayGoFirst:
    'Seniors, people with disabilities, booked patients and patients back from the lab may go first.',
};
const DESKS = {
  callText: 'Go now',
  whoMayGoFirst: 'Seniors and people with disabilities may go first.',
};

const MOST_IN_A_ROW = 4;

/** The screen on the wall of one department. It changes by itself and has no buttons. */
export function WaitingRoomScreen({ departmentId }) {
  const { data, error, refresh } = useLiveData(`/api/screen/waiting-room/${departmentId}`);
  if (!data) {
    return error ? <ErrorState message={error.message} onRetry={refresh} /> : <Loading />;
  }

  const { departmentName, kind, rooms, withoutRoom } = data;
  const { callText, whoMayGoFirst } = kind === 'clinic' ? CLINIC : DESKS;
  const isInRows = rooms.length > MOST_IN_A_ROW;
  const columns = rooms.length === MOST_IN_A_ROW ? 'lg:grid-cols-4' : 'lg:grid-cols-3';
  return (
    <main className="flex min-h-dvh flex-col lg:h-dvh">
      <header className="flex min-h-23 items-center justify-between border-b border-line px-8 pt-2.5 text-title font-bold">
        <h1>{departmentName}</h1>
        <p>{formatTime(data.now)}</p>
      </header>
      <ConnectionNotice error={error} />
      {rooms.length === 0 ? (
        <div className="grow">
          <EmptyState title="Nobody is working here now">This screen changes by itself.</EmptyState>
        </div>
      ) : (
        <ul
          className={`grid min-h-0 grow auto-rows-fr divide-line max-lg:divide-y lg:divide-x ${columns}`}
        >
          {rooms.map((room) => (
            <RoomColumn key={room.id} room={room} callText={callText} isInRows={isInRows} />
          ))}
        </ul>
      )}
      <footer className="border-t border-line px-8 pt-3.5 pb-2 text-button font-medium">
        {withoutRoom.length > 0 && (
          <p className="font-bold">Waiting for a free place: {withoutRoom.join(', ')}</p>
        )}
        <p>{whoMayGoFirst}</p>
      </footer>
    </main>
  );
}
