import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { useLiveData } from '@/lib/api/useLiveData';

/** Asks before someone pays for a number although a free visit waits for them. */
export function ReportReadyDialog({ visit, onPickTime, onNormalNumber, onClose }) {
  const { patientId, departmentId } = visit;
  const path = `/api/return-visits?patientId=${patientId}&departmentId=${departmentId}`;
  const { data: report, error } = useLiveData(path);

  return (
    <Dialog open title="The report is ready" onClose={onClose}>
      <p className="mt-2 mb-6">
        {report && `${report.name}'s visit with ${report.doctorName} is free. Pick a time instead?`}
        {!report && (error?.message ?? 'Loading')}
      </p>
      <div className="flex flex-col gap-3">
        <Button disabled={!report} onClick={() => onPickTime(report)}>
          Pick a time, free
        </Button>
        <Button look="soft" onClick={onNormalNumber}>
          Normal number, with the fee
        </Button>
      </div>
    </Dialog>
  );
}
