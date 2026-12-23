import toast from 'react-hot-toast';
import { Button } from '@/components/ui/Button';

/**
 * Says why a department takes no walk-ins now, and offers to book there instead.
 * It stays at the bottom of the screen, so it is visible wherever the patient has scrolled to.
 */
export function ClosedNotice({ clinic, patientId }) {
  const query = new URLSearchParams({
    patientId,
    departmentId: clinic.id,
    departmentName: clinic.name,
  });

  return (
    <div
      role="alert"
      className="sticky bottom-0 -mx-6 mt-auto -mb-6 border-t-3 border-ink bg-white px-6 pt-4 pb-5"
    >
      <p className="mb-3 leading-tight font-semibold">{clinic.problem}</p>
      <Button href={`/patient/booking?${query}`} arrow onClick={() => toast.dismiss()}>
        Book a time
      </Button>
    </div>
  );
}
