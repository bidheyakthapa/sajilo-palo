import { ArrowRight } from 'lucide-react';
import { useEffect } from 'react';
import toast from 'react-hot-toast';
import { ConnectionNotice } from '@/components/ui/ConnectionNotice';
import { useAction } from '@/lib/api/useAction';

/** The whole phone in teal: where to go now. It works for a room, a lab desk and a pharmacy counter. */
export function TurnScreen({ ticket, error, onComing, refresh }) {
  const { id, code, patientName, place } = ticket;
  const { run, isBusy } = useAction({ onError: refresh });
  const { word, number } = splitName(place.roomName ?? place.stationName);
  const isLong = word.length > 5;

  // A message about something else would cover where to go, and nothing is as urgent as this.
  useEffect(() => {
    toast.dismiss();
  }, []);

  function askForMoreTime() {
    run(`/api/ticket/${id}/more-time`, {}, () => {
      toast.success('Take your time. We call you again.');
      refresh();
    });
  }

  return (
    <div className="min-h-dvh bg-brand text-white">
      <ConnectionNotice error={error} />
      <main className="mx-auto flex min-h-dvh max-w-md flex-col px-6 pt-8.5 pb-6">
        <div className="flex flex-wrap items-start gap-x-2 text-subtitle leading-tight font-semibold">
          <p role="alert" className="max-w-full flex-1 wrap-break-word">
            {patientName}, it is
            <br />
            your turn
          </p>
          <p className="ml-auto text-title font-extrabold">{code}</p>
        </div>
        <div className="my-auto py-2">
          <p className="text-code font-medium">Go now to</p>
          <h1 className="font-extrabold">
            <span className={`-ml-1 block ${isLong ? 'text-long-word' : 'text-room-word'}`}>{word}</span>
            {number && <span className="-ml-[0.036em] block pt-[0.19em] text-room">{number}</span>}
          </h1>
        </div>
        {/* Not stuck to the bottom: with big text this block would cover the room number. */}
        <div className="flex flex-col gap-3">
          {place.location && (
            <p className="text-button leading-tight font-bold">{place.location}</p>
          )}
          <p className="font-medium">
            {place.stationName} will wait {place.minutesToCome} minutes
          </p>
          <button
            type="button"
            onClick={onComing}
            className="flex min-h-19 items-center justify-between rounded-button bg-white px-5.5 pt-2 text-code font-semibold text-ink"
          >
            I am coming
            <ArrowRight aria-hidden="true" size={26} className="-mt-2" />
          </button>
          <button
            type="button"
            disabled={isBusy}
            onClick={askForMoreTime}
            className="min-h-15 rounded-md border-2 border-white px-1 pt-1.5 font-semibold"
          >
            I need more time, let 2 people go
          </button>
        </div>
      </main>
    </div>
  );
}

/** 'Room 2' gives the word and the big number under it. */
function splitName(name) {
  const [, word, number] = name.match(/^(.*?)\s*(\d+)$/) ?? [null, name, null];
  return { word, number };
}
