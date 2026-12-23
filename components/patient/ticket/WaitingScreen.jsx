import { BellButton } from '@/components/patient/call/BellButton';
import { CancelVisit } from '@/components/patient/ticket/CancelVisit';
import { describeExpected } from '@/components/patient/ticket/describeExpected';
import { VisitSteps } from '@/components/patient/ticket/VisitSteps';
import { PeopleInLinePicture } from '@/components/ui/pictures/PeopleInLinePicture';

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
      <p className="mt-5.5 text-muted low:hidden">
        Please stay close. {place.expected && 'Your turn can come a little sooner. '}
        You can sit down, but keep this page open.
      </p>
      <p className="mt-2 hidden text-muted low:block">Stay close and keep this page open.</p>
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
  return (
    <>
      <ExpectedTime expected={expected} />
      <div className="-mx-6 mt-8 border-b-4 border-ink low:mt-3 px-6">
        <PeopleInLinePicture door={roomName?.replace(/\D/g, '')} ahead={peopleBefore} />
      </div>
      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-x-4 low:mt-2">
        <strong className="flex-1">{roomName ? `${roomName}, ${stationName}` : stationName}</strong>
        <span className="shrink-0">
          {peopleBefore === 0 ? 'You are next' : `${peopleBefore} before you`}
        </span>
      </div>
      {place.location && <p className="mt-1">{place.location}</p>}
      {statusText && (
        <p role="status" className="mt-4 border-l-4 border-ink pl-3.5 font-semibold low:mt-2">
          {stationName} is {statusText}.
        </p>
      )}
    </>
  );
}

/** Nothing while nobody can call them, or while a break runs over. Then nobody knows the time. */
function ExpectedTime({ expected }) {
  if (!expected) return null;
  return (
    <>
      <p className="mt-8 text-button font-medium low:mt-0 low:leading-tight">Expected</p>
      {/* With big text it may reach the edge of the screen, and then goes on to a second line. */}
      <p className="mt-1 -mr-6 -ml-0.5 text-expected font-extrabold">
        {describeExpected(expected)}
      </p>
    </>
  );
}

function NoDoctorYet({ place }) {
  return (
    <>
      <p className="mt-9 text-title font-bold text-balance low:mt-0">No doctor is free yet</p>
      <p className="mt-3">
        Please wait near {place.name}. The next free doctor takes you, and this page shows the room.
      </p>
      {place.location && <p className="mt-3 font-semibold">{place.location}</p>}
      <div className="low:mt-3">
        <ExpectedTime expected={place.expected} />
      </div>
    </>
  );
}
