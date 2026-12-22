import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { firstName } from '@/lib/firstName';

/** Asks what a patient wants when the doctor of their follow-up is away. */
export function DoctorAwayDialog({ visit, onOtherDoctor, onClose }) {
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
