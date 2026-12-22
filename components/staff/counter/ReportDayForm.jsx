import toast from 'react-hot-toast';
import { FocusedForm } from '@/components/staff/counter/FocusedForm';
import { ReportDayChips } from '@/components/staff/counter/ReportDayChips';
import { Button } from '@/components/ui/Button';
import { useForm } from '@/lib/api/useForm';
import { reportDaySchema } from '@/lib/validation/report';

/** Moves a report to another day. The patient's phone shows the new day by itself. */
export function ReportDayForm({ report, today, lastDay, onSaved }) {
  const { orderId, usualDays, expectedOn } = report;
  const { values, errors, change, formProps, isSending } = useForm({
    schema: reportDaySchema,
    path: '/api/lab/reports/day',
    // A late report already has a day in the past, so the lab starts from today.
    startValues: { orderId, expectedOn: expectedOn < today ? today : expectedOn },
    onSuccess: ({ message }) => {
      toast.success(message ?? 'The new day is saved.');
      onSaved();
    },
  });

  return (
    <FocusedForm {...formProps}>
      <ReportDayChips
        today={today}
        lastDay={lastDay}
        usualDays={usualDays}
        value={values.expectedOn}
        onChange={(day) => change('expectedOn', day)}
        error={errors.expectedOn}
      />
      <Button type="submit" size="medium" disabled={isSending}>
        Save the new day
      </Button>
    </FocusedForm>
  );
}
