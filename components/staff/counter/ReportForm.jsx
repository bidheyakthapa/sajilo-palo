import { useState } from 'react';
import toast from 'react-hot-toast';
import { ReportDayForm } from '@/components/staff/counter/ReportDayForm';
import { Button } from '@/components/ui/Button';
import { FileField } from '@/components/ui/FileField';
import { TextArea } from '@/components/ui/TextArea';
import { sendForm } from '@/lib/api/request';
import { useForm } from '@/lib/api/useForm';
import { attachReportSchema, REPORT_FILE_TYPES } from '@/lib/validation/report';

// Sent like any result, so the patient is told and comes back to the doctor for free.
const LOST_SAMPLE = 'The sample was lost. We need a new one. Please ask your doctor.';

/** Attaches one report as typed text, a file, or both. The lab can also move its day here. */
export function ReportForm({ report, today, lastDay, onSaved }) {
  const [changesDay, setChangesDay] = useState(false);
  const { values, errors, change, field, formProps, isSending } = useForm({
    schema: attachReportSchema,
    path: '/api/lab/reports',
    send: sendForm,
    startValues: { orderId: report.orderId, result: '', file: null },
    onSuccess: ({ message }) => {
      toast.success(message ?? 'The report is saved.');
      onSaved();
    },
  });

  if (changesDay) {
    return <ReportDayForm report={report} today={today} lastDay={lastDay} onSaved={onSaved} />;
  }
  return (
    <form {...formProps} className="flex flex-col gap-4 pt-2 pb-3">
      <p className="text-small text-muted">For {report.patientName}</p>
      <TextArea label="Result" {...field('result')} />
      {/* Off while the box has text, so that it never replaces a result. */}
      <Button
        look="soft"
        size="small"
        disabled={values.result.trim() !== ''}
        onClick={() => change('result', LOST_SAMPLE)}
      >
        The sample was lost
      </Button>
      <FileField
        label="Or a PDF, JPG or PNG file, 5 MB or less"
        accept={Object.keys(REPORT_FILE_TYPES).join(',')}
        error={errors.file}
        onChange={(file) => change('file', file)}
      />
      <Button type="submit" size="medium" disabled={isSending}>
        Save the report
      </Button>
      <button
        type="button"
        onClick={() => setChangesDay(true)}
        className="min-h-12 self-start text-small font-medium underline decoration-1 underline-offset-5"
      >
        Not ready? Change the day
      </button>
    </form>
  );
}
