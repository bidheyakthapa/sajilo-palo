import { VisitSteps } from '@/components/patient/ticket/VisitSteps';

/**
 * Where to go after paying. The live waiting ticket takes its place for the doctor, by adding
 * `clinic` to the list in TicketScreen. The lab and the pharmacy can do the same.
 */
export function NextPlaceScreen({ ticket }) {
  const { place } = ticket;
  if (!place) {
    return <p className="mt-9 text-large font-bold">You are not in a line now.</p>;
  }
  return (
    <>
      {place.kind === 'clinic' && <VisitSteps now="Doctor" />}
      <p className="mt-9 text-button font-medium">{place.isCalled ? 'Go now to' : 'Wait near'}</p>
      <p className="mt-1 text-title font-extrabold text-balance">{place.name}</p>
      <p className="mt-6 text-muted">
        {place.isCalled
          ? 'It is your turn.'
          : `We call ${ticket.code} when it is your turn. Keep this page open.`}
      </p>
    </>
  );
}
