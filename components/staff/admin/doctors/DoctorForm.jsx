import toast from 'react-hot-toast';
import { BreakFields } from '@/components/staff/admin/doctors/BreakFields';
import { DayFields } from '@/components/staff/admin/doctors/DayFields';
import { QuestionDialog } from '@/components/staff/admin/QuestionDialog';
import { useQuestion } from '@/components/staff/admin/useQuestion';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Select } from '@/components/ui/Select';
import { useForm } from '@/lib/api/useForm';
import { addDoctorSchema, saveDoctorSchema } from '@/lib/validation/admin/doctor';

const NO_DEPARTMENT = { value: '', label: 'Choose one' };
const NEW_DOCTOR = { name: '', departmentId: '', days: [], breaks: [], staffNo: '', pin: '' };

/** Adds a doctor, or changes one when `doctor` is given. `onAdded` receives the new id. */
export function DoctorForm({ doctor, data, refresh, onAdded }) {
  const path = doctor ? `/api/admin/doctors/${doctor.id}` : '/api/admin/doctors';
  const { handleAnswer, question } = useQuestion({
    onSaved: ({ name }) => {
      toast.success(`${name} is saved.`);
      return refresh();
    },
    onError: refresh,
  });
  const form = useForm({
    schema: doctor ? saveDoctorSchema : addDoctorSchema,
    path,
    startValues: doctor ? toValues(doctor) : NEW_DOCTOR,
    onSuccess: async (answer, values) => {
      await handleAnswer(path, values, answer);
      form.unlock();
      if (!doctor) onAdded(answer.id);
    },
    onError: ({ code }) => {
      if (code === 'changed_by_other') refresh();
    },
  });
  const { values, errors, field, change, formProps, isSending } = form;

  return (
    <>
      <h2 className="text-heading font-bold">{doctor ? doctor.name : 'New doctor'}</h2>
      <form {...formProps} className="flex flex-col gap-5.5">
        <div className="grid items-start gap-4 sm:grid-cols-2">
          <Field label="Name" autoComplete="off" {...field('name')} />
          <Select
            label="Department"
            options={[...(doctor ? [] : [NO_DEPARTMENT]), ...data.departments.map(toOption)]}
            {...field('departmentId')}
            onChange={(event) => change('departmentId', Number(event.target.value))}
          />
          {!doctor && <SignInFields field={field} />}
        </div>
        <DayFields
          days={values.days}
          rooms={data.rooms}
          errors={errors}
          onChange={(days) => change('days', days)}
        />
        <BreakFields
          breaks={values.breaks}
          errors={errors}
          onChange={(breaks) => change('breaks', breaks)}
        />
        <Button type="submit" disabled={isSending}>
          {doctor ? 'Save' : 'Add the doctor'}
        </Button>
      </form>
      <QuestionDialog question={question} />
    </>
  );
}

/** Only for a new doctor. Later, a new PIN has its own button. */
function SignInFields({ field }) {
  const number = { inputMode: 'numeric', autoComplete: 'off' };
  return (
    <>
      <Field label="Staff number, 4 digits" maxLength={4} {...number} {...field('staffNo')} />
      <Field label="First PIN, 6 digits" maxLength={6} {...number} {...field('pin')} />
    </>
  );
}

function toValues({ id, version, name, departmentId, days, breaks }) {
  return { id, version, name, departmentId, days, breaks };
}

function toOption({ id, name }) {
  return { value: id, label: name };
}
