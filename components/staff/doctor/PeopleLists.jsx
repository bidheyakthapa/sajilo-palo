import { formatDate } from '@/lib/time/clock';

/** The right side: who is next, who waits for a report, and sending the patient elsewhere. */
export function PeopleLists({ screen, onOpenHistory, onSendAway }) {
  const { line, waitingForReport, current, today } = screen;
  return (
    <aside className="flex min-w-0 flex-col gap-3">
      <h2 className="text-subtitle font-bold">Next</h2>
      <ul className="divide-y divide-line border-t-3 border-ink">
        {line.map(({ stopId, code, name, age, visitType }) => (
          <Person key={stopId} code={code} name={`${name}, ${age}`} detail={visitType} />
        ))}
      </ul>
      {line.length === 0 && <p className="text-muted">Nobody yet</p>}
      {waitingForReport.length > 0 && (
        <>
          <h2 className="mt-3 text-subtitle font-bold">Waiting for a report</h2>
          <ul className="divide-y divide-line border-t-3 border-ink">
            {waitingForReport.map((person) => (
              <Person
                key={person.ticketId}
                code={person.code}
                name={`${person.name}, ${person.age}`}
                detail={describeReports(person, today)}
                onOpen={() => onOpenHistory(person)}
              />
            ))}
          </ul>
        </>
      )}
      {current?.hasStarted && (
        <button
          type="button"
          onClick={onSendAway}
          className="mt-auto min-h-12 font-medium underline decoration-1 underline-offset-5"
        >
          Send to another department
        </button>
      )}
    </aside>
  );
}

/** With `onOpen`, a tap on the name opens what is known about the patient. */
function Person({ code, name, detail, onOpen }) {
  return (
    <li className="flex items-center gap-3.5 py-3">
      <span className="w-18.5 shrink-0 font-bold">{code}</span>
      <span className="min-w-0 text-small leading-snug">
        {onOpen ? (
          <button
            type="button"
            onClick={onOpen}
            className="min-h-12 text-left font-semibold underline decoration-1 underline-offset-5"
          >
            {name}
          </button>
        ) : (
          <span className="block font-semibold">{name}</span>
        )}
        <span className="block text-label text-muted">{detail}</span>
      </span>
    </li>
  );
}

function describeReports({ testCount, readyCount, expectedOn, visitDate }, today) {
  const parts = [];
  if (visitDate !== today) parts.push(`From ${formatDate(visitDate)}`);
  if (readyCount > 0) parts.push(`${readyCount} of ${testCount} ready`);
  if (expectedOn !== null && expectedOn !== today) parts.push(`Expected ${formatDate(expectedOn)}`);
  return parts.join('. ');
}
