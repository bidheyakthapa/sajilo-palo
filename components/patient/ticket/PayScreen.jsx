import { CancelVisit } from '@/components/patient/ticket/CancelVisit';
import { VisitSteps } from '@/components/patient/ticket/VisitSteps';
import { formatDate, formatTime } from '@/lib/time/clock';

/** Where to pay the ticket fee. When the clerk marks it as paid, the ticket page shows the next place. */
export function PayScreen({ ticket }) {
  const { place, checkedInAt } = ticket;
  const { amount, freeUntil } = place.payment;

  return (
    <>
      <VisitSteps now="Pay" />
      <p className="mt-9 text-button font-medium">{describeWhatToDo(place)}</p>
      <p className="-ml-0.75 text-place font-extrabold">
        {place.hasStation ? place.name : 'Please wait'}
      </p>
      {place.location && <p className="mt-1.5 font-semibold">{place.location}</p>}
      <dl className="mt-6.5 border-t border-line">
        <Row label="Ticket">
          <span className="text-heading">Rs {amount}</span>
        </Row>
        <Row label="Wait at the window">{describeWait(place)}</Row>
        <Row label="Come back free until">{formatDate(freeUntil)}</Row>
      </dl>
      <p className="mt-5 mb-6 text-muted">
        Your place is saved from {formatTime(checkedInAt)}. You get your doctor as soon as you pay.
      </p>
      <div className="mt-auto">
        <CancelVisit ticket={ticket} />
      </div>
    </>
  );
}

function Row({ label, children }) {
  return (
    <div className="flex min-h-15.5 items-center justify-between gap-4 border-b border-line pt-1">
      <dt>{label}</dt>
      <dd className="text-right font-bold">{children}</dd>
    </div>
  );
}

function describeWhatToDo({ hasStation, isCalled }) {
  if (!hasStation) return 'No payment window is open yet';
  return isCalled ? 'It is your turn. Pay now at' : 'Go now and pay at';
}

function describeWait({ hasStation, isCalled, waitMinutes }) {
  if (!hasStation) return 'Until one opens';
  if (isCalled) return 'Your turn now';
  const minutes = Math.ceil(waitMinutes);
  return minutes === 0 ? 'No wait' : `About ${minutes} min`;
}
