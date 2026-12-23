import { Check } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { formatTime } from '@/lib/time/clock';

/** One patient with what reception can do for them now. */
export function VisitRow({ visit, isBusy, onCheckIn, onGiveNumber, onCardSeen, onPutBack }) {
  const { name, age, startsAt, isLate, note, maySeeCard } = visit;

  return (
    <li className="flex min-h-21 flex-wrap items-center gap-x-4.5 gap-y-2 py-2.5">
      <span className={`w-18.5 shrink-0 pt-1 text-body font-bold ${isLate ? 'text-danger' : ''}`}>
        {startsAt && formatTime(startsAt)}
      </span>
      <span className="min-w-55 grow basis-55 leading-tight">
        <span className="block font-bold">
          {name}, {age}
        </span>
        <span className="block text-label text-muted">{note}</span>
      </span>
      {maySeeCard && (
        <div className="w-28">
          <Button look="marked" size="small" disabled={isBusy} onClick={() => onCardSeen(visit)}>
            Card seen
          </Button>
        </div>
      )}
      <div className="ml-auto w-33">
        <MainAction
          visit={visit}
          isBusy={isBusy}
          onCheckIn={onCheckIn}
          onGiveNumber={onGiveNumber}
          onPutBack={onPutBack}
        />
      </div>
    </li>
  );
}

function MainAction({ visit, isBusy, onCheckIn, onGiveNumber, onPutBack }) {
  if (visit.ticketStatus === 'missed') {
    return (
      <Button size="small" disabled={isBusy} onClick={() => onPutBack(visit)}>
        Put back
      </Button>
    );
  }
  if (visit.ticketId) {
    return (
      <p className="flex min-h-12 items-center justify-center gap-2 pt-1 font-bold">
        <Check aria-label="Checked in," size={24} className="-mt-1" />
        {visit.code}
      </p>
    );
  }
  // Someone with no booking must first say which department they need.
  const action = visit.departmentId ? onCheckIn : onGiveNumber;
  return (
    <Button size="small" disabled={isBusy} onClick={() => action(visit)}>
      {visit.departmentId ? 'Check in' : 'Give number'}
    </Button>
  );
}
