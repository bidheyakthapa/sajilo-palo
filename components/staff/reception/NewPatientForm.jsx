import { useQuestion } from '@/components/staff/admin/useQuestion';
import { SamePatientDialog } from '@/components/staff/reception/SamePatientDialog';
import { VisitFields } from '@/components/staff/reception/VisitFields';
import { ChoiceChips } from '@/components/ui/ChoiceChips';
import { Field } from '@/components/ui/Field';
import { useForm } from '@/lib/api/useForm';
import { addPatientSchema } from '@/lib/validation/reception';
import { SEXES } from '@/lib/validation/person';

const PATH = '/api/reception/patients';
const EMPTY = { name: '', age: '', phone: '', sex: '', departmentId: null, hasCard: false };

/** Adds someone who has never been here, with or without a phone, and prints a number. */
export function NewPatientForm({ onDone }) {
  const { handleAnswer, isBusy, question } = useQuestion({
    onSaved: (_, number) => onDone(number),
  });
  const form = useForm({
    schema: addPatientSchema,
    path: PATH,
    startValues: EMPTY,
    onSuccess: (answer, values) => {
      form.unlock();
      handleAnswer(PATH, values, answer);
    },
  });
  const { values, errors, field, change, formProps } = form;

  return (
    <>
      <form {...formProps} className="flex grow flex-col gap-4 [@media(max-height:800px)]:gap-2.5">
        <h2 className="text-subtitle font-bold">New patient</h2>
        <Field label="Full name" autoComplete="off" {...field('name')} />
        <div className="grid grid-cols-[1fr_2fr] gap-3.5">
          <Field
            label="Age"
            inputMode="numeric"
            maxLength={3}
            autoComplete="off"
            {...field('age')}
          />
          <Field label="Phone, if any" type="tel" autoComplete="off" {...field('phone')} />
        </div>
        <ChoiceChips
          label="Sex"
          options={SEXES}
          value={values.sex}
          error={errors.sex}
          onChange={(sex) => change('sex', sex)}
        />
        <VisitFields form={{ ...form, isSending: form.isSending || isBusy }} />
      </form>
      {question && <SamePatientDialog question={question} onPrint={onDone} />}
    </>
  );
}
