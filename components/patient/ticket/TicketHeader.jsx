import { ChevronLeft } from 'lucide-react';
import Link from 'next/link';

/** The teal top of a ticket page: the number, who it is for and the department. */
export function TicketHeader({ ticket }) {
  return (
    <header className="flex items-end justify-between bg-brand px-6 pt-3 pb-2.5 text-white">
      <div>
        {/* "relative" keeps the arrow on top. The big number under it reaches further up than it
            looks, and would catch every tap on the arrow. */}
        <Link
          href="/patient"
          aria-label="Back to home"
          className="relative -ml-3 flex size-12 items-center justify-center"
        >
          <ChevronLeft aria-hidden="true" size={34} className="-mt-2" />
        </Link>
        <h1 className="mt-1 -ml-0.75 text-number font-extrabold">{ticket.code}</h1>
      </div>
      <p className="pb-1.5 text-right leading-tight font-medium">
        {ticket.patientName}
        <br />
        {ticket.departmentName}
      </p>
    </header>
  );
}
