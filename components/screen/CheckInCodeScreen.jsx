'use client';

import { ConnectionNotice } from '@/components/ui/ConnectionNotice';
import { ErrorState, Loading } from '@/components/ui/ScreenStates';
import { useLiveData } from '@/lib/api/useLiveData';
import { formatTime } from '@/lib/time/clock';

const STEPS = ['Open your phone camera', 'Point it at this code', 'Tap the link that shows up'];

/**
 * The screen near the reception desk. It asks for the code every few seconds, so a new one
 * shows by itself and always follows the clock of the server.
 */
export function CheckInCodeScreen() {
  const { data, error, refresh } = useLiveData('/api/screen/check-in-code');

  return (
    // On a wall screen of 1920 or more, everything is drawn one and a half times as big.
    <div className="flex min-h-dvh flex-col bg-brand text-white lg:flex-row min-[1920px]:min-h-[calc(100dvh/1.5)] min-[1920px]:[zoom:1.5]">
      <main className="flex grow flex-col justify-between gap-10 px-6 pt-10 pb-8 lg:px-14 lg:pt-12">
        <h1 className="text-number leading-[0.92] font-extrabold lg:-ml-1.25 lg:text-poster lg:tracking-[-5px]">
          Take a<br />
          number
        </h1>
        <div>
          <ol>
            {STEPS.map((step, index) => (
              <li
                key={step}
                className="flex items-center gap-6.5 border-t-2 border-white/50 pt-4 pb-2.5 text-large leading-tight font-semibold"
              >
                <span className="w-6 shrink-0 font-extrabold">{index + 1}</span>
                {step}
              </li>
            ))}
          </ol>
          <p className="border-t-2 border-white/50 pt-4.5 text-subtitle">
            No phone? Go to the reception desk.
          </p>
        </div>
      </main>
      <aside className="flex flex-col items-center justify-center gap-7 bg-brand-soft px-9 py-10 text-ink lg:w-141.5">
        {data && <CodePicture data={data} />}
        {!data && !error && <Loading />}
        {!data && error && <ErrorState message={error.message} onRetry={refresh} />}
        {data && <ConnectionNotice error={error} />}
      </aside>
    </div>
  );
}

function CodePicture({ data }) {
  return (
    <>
      <div className="bg-white p-8">
        {/* A plain img, because next/image cannot make a picture inside a link any smaller. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={data.picture} alt="Check-in QR code" className="block size-full max-w-107.5" />
      </div>
      <p className="text-subtitle font-medium">New code at {formatTime(data.changesAt)}</p>
    </>
  );
}
