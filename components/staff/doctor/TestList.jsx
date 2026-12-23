import { formatDate } from '@/lib/time/clock';

/** Tests with their results, or when the report should come. An earlier day has a `visitDate`. */
export function TestList({ tests }) {
  return (
    <ul className="divide-y divide-line">
      {tests.map((test) => (
        <li key={test.id} className="flex flex-wrap justify-between gap-x-6 py-2 text-small">
          <span className="font-semibold">
            {test.name}
            {test.visitDate && `, from ${formatDate(test.visitDate)}`}
          </span>
          <span className="whitespace-pre-line">
            {describeResult(test)} {test.hasFile && <FileLink id={test.id} />}
          </span>
        </li>
      ))}
    </ul>
  );
}

function describeResult({ status, result, expectedOn }) {
  if (status === 'reported') return result;
  return expectedOn ? `Expected ${formatDate(expectedOn)}` : 'No sample yet';
}

/** Opening the file is written down, like every look into a record. */
function FileLink({ id }) {
  return (
    <a
      href={`/api/reports/${id}/file`}
      target="_blank"
      className="font-medium underline decoration-1 underline-offset-5"
    >
      Open the file
    </a>
  );
}
