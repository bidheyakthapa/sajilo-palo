import { ArrowRight } from 'lucide-react';
import { Ticket } from '@/components/ui/Ticket';
import { useLiveData } from '@/lib/api/useLiveData';
import { formatWait } from '@/lib/time/formatWait';

/** The big ticket on the home page of someone who has no number yet. */
export function TakeNumberTicket() {
  // The wait is only extra help, so this ticket works without it too.
  const { data: clinics } = useLiveData('/api/clinics');

  return (
    <Ticket
      href="/patient/join"
      bottom={
        <>
          <span className="font-semibold">{describeWait(clinics?.[0])}</span>
          <ArrowRight aria-hidden="true" size={26} className="-mt-2" />
        </>
      }
    >
      I am at the hospital
      <span className="mt-6.5 block text-ticket font-extrabold">
        Take a<br />
        number
      </span>
    </Ticket>
  );
}

function describeWait(clinic) {
  if (!clinic) return 'Start here';
  if (clinic.waitMinutes === null) return `${clinic.name} is closed for walk-ins`;
  if (clinic.waitMinutes <= 0) return `No wait in ${clinic.name} now`;
  return `${clinic.name} wait now, ${formatWait(clinic.waitMinutes)}`;
}
