import { useState } from 'react';
import toast from 'react-hot-toast';
import { NewPinDialog } from '@/components/staff/admin/NewPinDialog';
import { QuestionDialog } from '@/components/staff/admin/QuestionDialog';
import { useQuestion } from '@/components/staff/admin/useQuestion';
import { Button } from '@/components/ui/Button';
import { placeOf } from '@/lib/auth/places';

/** Each person with a button for a new PIN, and one to block them when they have left. */
export function StaffList({ staff, refresh }) {
  const [person, setPerson] = useState(null); // who gets a new PIN
  const { send, isBusy, question } = useQuestion({
    onSaved: () => {
      toast.success('This person can no longer sign in.');
      return refresh();
    },
    onError: refresh,
  });

  return (
    <>
      <ul className="border-t-3 border-ink">
        {staff.map((each) => (
          <StaffRow
            key={each.id}
            person={each}
            isBusy={isBusy}
            onNewPin={() => setPerson({ ...each, staffId: each.id })}
            onBlock={() => send(`/api/admin/staff/${each.id}/block`)}
          />
        ))}
      </ul>
      {person && (
        <NewPinDialog person={person} onSaved={refresh} onClose={() => setPerson(null)} />
      )}
      <QuestionDialog
        question={question}
        title="Has this person left?"
        agreeLabel="Yes, block them"
      />
    </>
  );
}

function StaffRow({ person, isBusy, onNewPin, onBlock }) {
  const { staffNo, name, role, deskName, isBlocked } = person;
  const place = placeOf(role).label;
  const detail = deskName ? `${place}, at ${deskName} now` : place;

  return (
    <li className="flex min-h-18 flex-wrap items-center gap-x-5 gap-y-1 border-b border-line py-2">
      <p className="w-14 pt-1 font-semibold">{staffNo}</p>
      <div className={`grow basis-48 pt-1 leading-tight ${isBlocked ? 'text-muted' : ''}`}>
        <p className="font-bold">{name}</p>
        <p className="text-label">{isBlocked ? 'Has left' : detail}</p>
      </div>
      <div>
        <Button look="outline" size="small" onClick={onNewPin}>
          {isBlocked ? 'Let them back in' : 'New PIN'}
        </Button>
      </div>
      <div className="w-20">
        {!isBlocked && (
          <Button look="danger" disabled={isBusy} onClick={onBlock}>
            Has left
          </Button>
        )}
      </div>
    </li>
  );
}
