import { useState } from 'react';
import toast from 'react-hot-toast';
import { NewPinDialog } from '@/components/staff/admin/NewPinDialog';
import { QuestionDialog } from '@/components/staff/admin/QuestionDialog';
import { useQuestion } from '@/components/staff/admin/useQuestion';
import { Button } from '@/components/ui/Button';

/** The staff number, a new PIN, and what to press when a doctor leaves the hospital. */
export function DoctorAccess({ doctor, refresh }) {
  const { id, staffId, staffNo, name, isBlocked } = doctor;
  const [isGivingPin, setIsGivingPin] = useState(false);
  const { send, isBusy, question } = useQuestion({
    onSaved: () => {
      toast.success(`${name} has left the hospital.`);
      return refresh();
    },
    onError: refresh,
  });

  return (
    <div className="flex flex-col gap-3">
      {isBlocked && <h2 className="text-heading font-bold">{name} has left the hospital</h2>}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-line pt-3.5">
        <p className="grow pt-1">
          <strong>Staff number:</strong> {staffNo}
        </p>
        <div>
          <Button look="outline" size="small" onClick={() => setIsGivingPin(true)}>
            {isBlocked ? 'Let them back in' : 'Give a new PIN'}
          </Button>
        </div>
        {!isBlocked && (
          <Button
            look="danger"
            disabled={isBusy}
            onClick={() => send(`/api/admin/doctors/${id}/left`)}
          >
            Has left the hospital
          </Button>
        )}
      </div>
      {isGivingPin && (
        <NewPinDialog
          person={{ staffId, name, isBlocked }}
          onSaved={refresh}
          onClose={() => setIsGivingPin(false)}
        />
      )}
      <QuestionDialog
        question={question}
        title={`Has ${name} left?`}
        agreeLabel="Yes, they have left"
      />
    </div>
  );
}
