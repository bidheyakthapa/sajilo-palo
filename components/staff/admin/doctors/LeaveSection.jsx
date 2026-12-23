import { Calendar } from 'lucide-react';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { LeaveForm } from '@/components/staff/admin/doctors/LeaveForm';
import { Button } from '@/components/ui/Button';
import { useAction } from '@/lib/api/useAction';
import { formatDayAndDate } from '@/lib/time/clock';

/** The days off that are planned, and a small form to add more. Each is saved at once. */
export function LeaveSection({ doctor, today, refresh }) {
  const { id, name, leaves } = doctor;
  const [isAdding, setIsAdding] = useState(false);
  const { run, isBusy } = useAction({ onError: refresh });

  function remove(leave) {
    const finish = () => {
      toast.success(`${name} works on these days again.`);
      return refresh();
    };
    run(`/api/admin/doctors/${id}/leave/${leave.id}`, {}, finish, 'DELETE');
  }

  return (
    <div className="flex flex-col gap-2 border-t border-line pt-3.5">
      <div className="flex flex-wrap items-center gap-3">
        <Calendar aria-hidden="true" size={26} className="shrink-0" />
        <p className="grow pt-1">
          <strong>Leave:</strong> {leaves.length === 0 && 'none planned'}
        </p>
        {!isAdding && (
          <div>
            <Button look="outline" size="small" onClick={() => setIsAdding(true)}>
              Add leave
            </Button>
          </div>
        )}
      </div>
      {leaves.map((leave) => (
        <div key={leave.id} className="flex flex-wrap items-center gap-x-4 pl-9.5">
          <p className="grow pt-1">{describeLeave(leave)}</p>
          <Button look="danger" disabled={isBusy} onClick={() => remove(leave)}>
            Remove
          </Button>
        </div>
      ))}
      {isAdding && (
        <LeaveForm
          doctor={doctor}
          today={today}
          refresh={refresh}
          onClose={() => setIsAdding(false)}
        />
      )}
    </div>
  );
}

function describeLeave({ fromDate, toDate }) {
  if (fromDate === toDate) return formatDayAndDate(fromDate);
  return `${formatDayAndDate(fromDate)} to ${formatDayAndDate(toDate)}`;
}
