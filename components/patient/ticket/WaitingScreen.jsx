import { BellButton } from '@/components/patient/call/BellButton';
import { CancelVisit } from '@/components/patient/ticket/CancelVisit';
import { VisitSteps } from '@/components/patient/ticket/VisitSteps';
import { PeopleInLinePicture } from '@/components/ui/pictures/PeopleInLinePicture';
import { formatTime } from '@/lib/time/clock';

/**
 * Waiting for a doctor: when, where, and how many people are before you. The two buttons stay in
 * view on any phone. On a low one, what matters least is smaller or left out.
 */
export function WaitingScreen({ ticket }) {
  const { place } = ticket;
  return (
    <>
      <div className="low:hidden">
        <VisitSteps now="Doctor" />
      </div>
      {place.hasStation ? <PlaceInLine place={place} /> : <NoDoctorYet place={place} />}
      <p className="mt-5.5 text-muted low:mt-2">
        <span className="low:hidden">You can sit down. </span>
        Keep this page open and stay close.
        <span className="low:hidden"> Your turn can come a little sooner.</span>
      </p>
      {/* With a long name or a break, the text above goes on behind the buttons and fades out. */}
      <div className="sticky bottom-0 mt-auto -mb-5 bg-white pt-4 pb-2 before:pointer-events-none before:absolute before:inset-x-0 before:bottom-full before:h-5 before:bg-linear-to-t before:from-white before:to-transparent low:pt-2 low:pb-0">
        <BellButton />
        <CancelVisit ticket={ticket} label="Leave the line" />
      </div>
    </>
  );
}

function PlaceInLine({ place }) {
  const { roomName, stationName, peopleBefore, expected, statusText } = place;
  const { intro, time } = describeExpected(expected);
  return (
    <>
      <p className="mt-8 text-button font-medium low:mt-0 low:leading-tight">{intro}</p>
      <p className="mt-1 -ml-0.5 text-expected font-extrabold whitespace-nowrap">{time}</p>
      <div className="-mx-6 mt-8 border-b-4 low:mt-3 border-ink px-6">
        <PeopleInLinePicture door={roomName?.replace(/\D/g, '')} ahead={peopleBefore} />
      </div>
      <div className="mt-3.5 flex items-center low:mt-2 justify-between gap-4">
        <strong>{roomName ? `${roomName}, ${stationName}` : stationName}</strong>
        <span className="shrink-0">
          {peopleBefore === 0 ? 'You are next' : `${peopleBefore} before you`}
        </span>
      </div>
      {place.location && <p className="mt-1">{place.location}</p>}
      {statusText && (
        <p role="status" className="mt-4 border-l-4 low:mt-2 border-ink pl-3.5 font-semibold">
          {stationName} is {statusText}.
        </p>
      )}
    </>
  );
}

/** One time, or a range when there is a second one. */
function describeExpected({ from, to }) {
  if (to === null) return { intro: 'The doctor will see you at about', time: formatTime(from) };
  const time = `${formatTime(from)} and ${formatTime(to)}`;
  return { intro: 'The doctor will see you between', time };
}

function NoDoctorYet({ place }) {
  return (
    <>
      <p className="mt-9 low:mt-0 text-title font-bold text-balance">No doctor is free yet</p>
      <p className="mt-3">
        Please wait near {place.name}. The next free doctor takes you, and this page shows the room.
      </p>
      {place.location && <p className="mt-3 font-semibold">{place.location}</p>}
    </>
  );
}
