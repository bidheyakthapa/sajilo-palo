import Link from 'next/link';

/** The way to what the doctor wrote, while the visit is still going on. */
export function SummaryLink({ ticketId }) {
  return (
    <Link
      href={`/patient/visits/${ticketId}`}
      className="mt-auto flex min-h-12 items-center self-start pt-4 font-medium underline decoration-1 underline-offset-5"
    >
      What the doctor said
    </Link>
  );
}
