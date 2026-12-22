import { formatDate } from '@/lib/time/clock';

/** Tests with their results, or when the report should come. */
export function TestList({ tests }) {
  return (
    <ul className="divide-y divide-line">
      {tests.map((test) => (
        <li key={test.name} className="flex flex-wrap justify-between gap-x-6 py-2 text-small">
          <span className="font-semibold">{test.name}</span>
          <span className="whitespace-pre-line">{describeResult(test)}</span>
        </li>
      ))}
    </ul>
  );
}

function describeResult({ status, result, hasFile, expectedOn }) {
  if (status === 'reported') return result ?? (hasFile ? 'The report is a file' : '');
  return expectedOn ? `Expected ${formatDate(expectedOn)}` : 'No sample yet';
}
