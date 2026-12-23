import { PatientPage } from '@/components/patient/PatientPage';
import { Button } from '@/components/ui/Button';
import { PageHeading } from '@/components/ui/PageHeading';
import { Ticket } from '@/components/ui/Ticket';
import { formatMonth, formatShortDay, formatTime } from '@/lib/time/clock';

/** "See you then", right after a time is booked. */
export function BookedScreen({ booking }) {
  const { id, patientName, departmentName, startsAt, feeNote, lateAfterMinutes } = booking;
  const advice = [
    `Ticket: ${feeNote}.`,
    'Come 10 minutes early.',
    'Scan the code at reception when you arrive.',
    `If you are more than ${lateAfterMinutes} minutes late, you wait with the walk-ins.`,
  ];

  return (
    <PatientPage>
      <div className="pt-6.5 pb-6.5">
        <PageHeading title="See you then" />
      </div>
      <Ticket bottom={`${formatMonth(startsAt)}, booked`}>
        <span className="flex justify-between">
          <span>{patientName}</span>
          <span>{departmentName}</span>
        </span>
        <span className="mt-6.5 mb-1.5 block text-place leading-[0.9] font-extrabold">
          {formatShortDay(startsAt)}
          <br />
          {formatTime(startsAt)}
        </span>
      </Ticket>
      <ul className="mt-6.5 mb-8">
        {advice.map((text) => (
          <li key={text} className="border-t border-line pt-3.5 pb-2.5">
            {text}
          </li>
        ))}
      </ul>
      <div className="mt-auto">
        <Button href="/patient" arrow>
          Done
        </Button>
        <Button look="link" href={`/patient/appointments/${id}/change`}>
          Change the time
        </Button>
      </div>
    </PatientPage>
  );
}
