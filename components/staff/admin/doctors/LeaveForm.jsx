import toast from 'react-hot-toast';
import { QuestionDialog } from '@/components/staff/admin/QuestionDialog';
import { useQuestion } from '@/components/staff/admin/useQuestion';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { useForm } from '@/lib/api/useForm';
import { addLeaveSchema } from '@/lib/validation/admin/doctor';

/** The first and last day of a new leave. If patients are booked then, the server asks first. */
export function LeaveForm({ doctor, today, refresh, onClose }) {
  const path = `/api/admin/doctors/${doctor.id}/leave`;
  const { handleAnswer, question } = useQuestion({
    onSaved: () => {
      onClose();
      toast.success(`The leave of ${doctor.name} is saved.`);
      return refresh();
    },
    onError: refresh,
  });
  const form = useForm({
    schema: addLeaveSchema,
    path,
    startValues: { id: doctor.id, fromDate: '', toDate: '' },
    onSuccess: (answer, values) => {
      form.unlock();
      handleAnswer(path, values, answer);
    },
  });

  return (
    <>
      <form {...form.formProps} className="grid items-start gap-4 sm:grid-cols-2">
        <Field label="First day" type="date" min={today} {...form.field('fromDate')} />
        <Field label="Last day" type="date" min={today} {...form.field('toDate')} />
        <Button type="submit" size="medium" disabled={form.isSending}>
          Save the leave
        </Button>
        <Button look="soft" size="medium" onClick={onClose}>
          Go back
        </Button>
      </form>
      <QuestionDialog question={question} />
    </>
  );
}
