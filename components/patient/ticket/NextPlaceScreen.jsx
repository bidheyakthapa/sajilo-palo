import { VisitSteps } from '@/components/patient/ticket/VisitSteps';

/** Where to go or wait, when no other page fits: after "I am coming", with the doctor, or a desk. */
export function NextPlaceScreen({ ticket }) {
  const { place } = ticket;
  if (!place) {
    return <p className="mt-9 text-large font-bold">You are not in a line now.</p>;
  }
  const { intro, text } = describe(ticket);
  return (
    <>
      {place.kind === 'clinic' && <VisitSteps now="Doctor" />}
      <p className="mt-9 text-button font-medium">{intro}</p>
      <p className="mt-1 text-title font-extrabold text-balance">{place.name}</p>
      {!place.isBeingSeen && place.location && (
        <p className="mt-3 text-button font-semibold">{place.location}</p>
      )}
      <p className="mt-6 text-muted">{text}</p>
    </>
  );
}

function describe({ code, place }) {
  if (place.isBeingSeen) {
    return { intro: 'You are in', text: 'This page shows what to do next when you are done.' };
  }
  if (place.isCalled) return { intro: 'Go now to', text: 'They are waiting for you.' };
  return {
    intro: 'Wait near',
    text: `We call ${code} when it is your turn. Keep this page open and stay close.`,
  };
}
