import { PickReturnTime } from '@/components/patient/ticket/PickReturnTime';
import { NextVisit } from '@/components/patient/visit/NextVisit';
import { ReportRow } from '@/components/patient/visit/ReportRow';
import { SummaryLink } from '@/components/patient/visit/SummaryLink';
import { Button } from '@/components/ui/Button';
import { PageHeading } from '@/components/ui/PageHeading';
import { Ticket } from '@/components/ui/Ticket';
import { joinWithAnd } from '@/lib/joinWithAnd';
import { formatDayAndDate } from '@/lib/time/clock';

/** A patient who is at home until the report comes, or until they come back with it. */
export function ReportScreen({ ticket }) {
  const { report } = ticket.afterDoctor;
  const { title, text } = describeReport(report);

  return (
    <>
      <PageHeading title={title} backHref="/patient" aside={`${ticket.patientName}, ${ticket.code}`} />
      <p className="mt-3.5 mb-6">{text}</p>
      {report.isReady ? (
        <ReadyReport ticketId={ticket.id} report={report} />
      ) : (
        <ReportDate report={report} />
      )}
      <SummaryLink ticketId={ticket.id} />
      {/* While there is no time yet, the big button is "Pick a time". */}
      {(!report.isReady || report.nextVisit) && (
        <div className="mt-3">
          <Button href="/patient" arrow>
            OK
          </Button>
        </div>
      )}
    </>
  );
}

function describeReport({ isReady, isLate, isDayOfVisit, doctorName, nextVisit }) {
  if (isReady) {
    const who = nextVisit?.isOtherDoctor ? nextVisit.doctorName : `${doctorName} again`;
    return {
      title: 'Your report is ready',
      text: `See ${who} about it. That visit is free, even after 7 days.`,
    };
  }
  if (isLate) {
    return {
      title: 'Taking longer than expected',
      text: 'The lab is still working on your test. You see it here as soon as it is ready.',
    };
  }
  return {
    title: isDayOfVisit ? 'You can go home now' : 'Your report is not ready yet',
    text: 'The lab has your sample. This test takes a few days.',
  };
}

function ReportDate({ report }) {
  const { readyOn, isLate, tests, doctorName, nextVisit } = report;
  const [weekday, day, month] = formatDayAndDate(readyOn).split(' ');
  const missing = tests.filter(({ isReady }) => !isReady).map(({ name }) => name);

  return (
    <>
      <Ticket bottom={joinWithAnd(missing)}>
        <p>{isLate ? 'Your report was due on' : 'Your report should be ready on'}</p>
        <p className="mt-9 mb-1 -ml-1 flex items-end gap-3.5">
          <span className="text-token font-extrabold">{day}</span>
          <span className="text-heading leading-tight font-bold">
            {weekday}
            <br />
            {month}
          </span>
        </p>
      </Ticket>
      {nextVisit ? (
        <div className="mt-6.5">
          <NextVisit visit={nextVisit} />
        </div>
      ) : (
        <>
          <h2 className="mt-6.5 text-button font-bold">When it is ready</h2>
          <p className="mt-1.5">
            You see it here. Then pick a time with {doctorName}. That visit is free, even after 7
            days.
          </p>
        </>
      )}
    </>
  );
}

function ReadyReport({ ticketId, report }) {
  const { tests, nextVisit } = report;
  return (
    <>
      <ul className="mb-6 divide-y divide-line border-y border-line">
        {tests.map((test) => (
          <ReportRow key={test.id} report={test} />
        ))}
      </ul>
      {nextVisit ? <NextVisit visit={nextVisit} /> : <PickReturnTime ticketId={ticketId} />}
    </>
  );
}
