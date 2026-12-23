import { ArrowRight } from 'lucide-react';
import { Ticket } from '@/components/ui/Ticket';
import { sayDoctorHasGone } from '@/lib/sayDoctorHasGone';

/** A number that someone in the family has now. A tap opens the whole ticket. */
export function ActiveTicket({ ticket }) {
  return (
    <Ticket
      href={`/patient/ticket/${ticket.id}`}
      bottom={
        <>
          <span className="font-semibold">{describeNextStep(ticket)}</span>
          <ArrowRight aria-hidden="true" size={26} className="-mt-2 shrink-0" />
        </>
      }
    >
      <span className="flex justify-between">
        <span>{ticket.patientName}</span>
        <span>{ticket.departmentName}</span>
      </span>
      <span className="mt-6.5 mb-1 -ml-1 block text-number font-extrabold">{ticket.code}</span>
    </Ticket>
  );
}

function describeNextStep({ place, choice }) {
  if (choice) return `${sayDoctorHasGone(choice)}. Please choose`;
  if (!place) return 'Waiting for your report';
  if (place.isBeingSeen) return `With ${place.stationName} now`;
  if (place.isCalled) return `Go now to ${place.name}`;
  return place.kind === 'payment' ? `Pay at ${place.name}` : `Wait for ${place.name}`;
}
