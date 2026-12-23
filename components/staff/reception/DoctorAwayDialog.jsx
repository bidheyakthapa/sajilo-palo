import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { firstName } from '@/lib/firstName';
import { sayDoctorsAreAway } from '@/lib/sayDoctorsAreAway';

/**
 * Asks what a patient wants when the doctor of their visit is away. Another doctor is offered only
 * to a follow-up, and only while someone else is here.
 */
export function DoctorAwayDialog({ visit, onOtherDoctor, onClose }) {
  if (!visit.hasOtherDoctor) {
    return (
      <Dialog open title={sayDoctorsAreAway(visit.departmentName)} onClose={onClose}>
        <p className="mt-2 mb-6">
          Do not check in {firstName(visit.name)}. They can pick another day on the phone, under
          Visits.
        </p>
        <Button onClick={onClose}>Go back</Button>
      </Dialog>
    );
  }

  return (
    <Dialog open title={`${visit.doctorName} is away today`} onClose={onClose}>
      <p className="mt-2 mb-6">
        Ask {firstName(visit.name)}: see another doctor today, or come back on another day?
      </p>
      <div className="flex flex-col gap-3">
        <Button onClick={onOtherDoctor}>Another doctor today</Button>
        <Button look="soft" onClick={onClose}>
          Another day, do not check in
        </Button>
      </div>
    </Dialog>
  );
}
