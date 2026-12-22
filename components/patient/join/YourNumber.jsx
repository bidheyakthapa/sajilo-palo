import { PatientPage } from '@/components/patient/PatientPage';
import { Button } from '@/components/ui/Button';
import { PageHeading } from '@/components/ui/PageHeading';
import { Ticket } from '@/components/ui/Ticket';
import { TokenCode } from '@/components/ui/TokenCode';
import { firstName } from '@/lib/firstName';
import { formatDayAndDate, formatTime } from '@/lib/time/clock';

/** The last step: the number, and what to do next. */
export function YourNumber({ number }) {
  const { ticketId, code, patientName, departmentName, checkedInAt, mustPay, lateNote } = number;
  const time = formatTime(checkedInAt);

  return (
    <PatientPage>
      <div className="pt-6.5 pb-6.5">
        <PageHeading title="This is your number" />
      </div>
      <Ticket
        bottom={
          <>
            {formatDayAndDate(checkedInAt)}
            <strong>{time}</strong>
          </>
        }
      >
        <span className="flex justify-between">
          <span>{firstName(patientName)}</span>
          <span>{departmentName}</span>
        </span>
        <span className="mt-8.5 mb-3.5 block">
          <TokenCode>{code}</TokenCode>
        </span>
      </Ticket>
      <p className="mt-6.5">
        {lateNote ? `${lateNote} ` : ''}
        Your place is saved from {time}
        {mustPay ? ', even while you pay.' : '. You have nothing to pay.'}
      </p>
      <div className="mt-auto pt-6">
        <Button href={`/patient/ticket/${ticketId}`} arrow>
          {mustPay ? 'Next, pay for the ticket' : 'See where to go'}
        </Button>
      </div>
    </PatientPage>
  );
}
