import { useEffect, useState } from 'react';
import { TestList } from '@/components/staff/doctor/TestList';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { EmptyState, ErrorState, Loading } from '@/components/ui/ScreenStates';
import { sendJson } from '@/lib/api/request';
import { formatDate } from '@/lib/time/clock';

// It is sent like a change, because the opening is written down. But for the doctor it is reading.
const NOT_LOADED = 'The earlier visits did not load. Close this and open it again.';

/** What doctors wrote about a patient before. Every opening is written down, so it loads once. */
export function HistoryDialog({ patient, onClose }) {
  const [visits, setVisits] = useState(null);
  const [error, setError] = useState(null);
  const { patientId, name } = patient;

  useEffect(() => {
    sendJson('POST', '/api/consult/history', { patientId }).then(setVisits, setError);
  }, [patientId]);

  // The focus goes back to "Earlier visits", where Enter would open this again. While a patient
  // is on the way, Enter means Start, so nothing may have the focus then.
  const isOnTheWay = patient.hasStarted === false;
  useEffect(() => {
    return () => {
      if (isOnTheWay) document.activeElement?.blur();
    };
  }, [isOnTheWay]);

  return (
    <Dialog open size="wide" title={`Earlier visits of ${name}`} onClose={onClose}>
      {!visits && !error && <Loading />}
      {error && <ErrorState message={error.status === 0 ? NOT_LOADED : error.message} />}
      {visits?.length === 0 && <EmptyState title="No earlier visits" />}
      <ul className="mt-3 mb-5 divide-y divide-line">
        {visits?.map((visit) => (
          <Visit key={visit.id} visit={visit} />
        ))}
      </ul>
      <Button look="soft" size="medium" onClick={onClose}>
        Close
      </Button>
    </Dialog>
  );
}

function Visit({ visit }) {
  const { finishedAt, doctorName, departmentName, patientSummary, privateNotes, tests } = visit;
  return (
    <li className="flex flex-col gap-1.5 py-4 text-small">
      <h3 className="font-bold">
        {formatDate(finishedAt)}, {doctorName}, {departmentName}
      </h3>
      {patientSummary && <p className="whitespace-pre-line">{patientSummary}</p>}
      {privateNotes && (
        <p className="whitespace-pre-line">
          <span className="font-semibold">Private: </span>
          {privateNotes}
        </p>
      )}
      <TestList tests={tests} />
      {visit.medicines.map((medicine) => (
        <p key={medicine.medicineId}>{describeMedicine(medicine)}</p>
      ))}
    </li>
  );
}

function describeMedicine({ name, morning, day, night, days }) {
  const times = [morning && 'morning', day && 'day', night && 'night'].filter(Boolean);
  return `${name}: ${times.join(', ')}, for ${days} ${days === 1 ? 'day' : 'days'}`;
}
