import { Button } from '@/components/ui/Button';
import { ChoiceChips } from '@/components/ui/ChoiceChips';
import { Field } from '@/components/ui/Field';
import { PageHeading } from '@/components/ui/PageHeading';
import { useForm } from '@/lib/api/useForm';
import { newPatientSchema } from '@/lib/validation/signIn';

const SEXES = [
  { value: 'female', label: 'Female' },
  { value: 'male', label: 'Male' },
  { value: 'other', label: 'Other' },
];

/** Step 3: a new phone number tells us who it belongs to. */
export function NewPatientStep({ phone, code, onSuccess, onError, onBack }) {
  const { values, errors, change, field, submit, isSending } = useForm({
    schema: newPatientSchema,
    path: '/api/auth/new-patient',
    startValues: { phone, code, name: '', age: '', sex: '' },
    onSuccess,
    onError,
  });

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-6 py-5">
      <PageHeading title="Tell us about you" onBack={onBack} />
      <p className="mt-3 mb-6 text-muted">This is your first time here. We ask only once.</p>
      <form onSubmit={submit} noValidate className="flex grow flex-col gap-5">
        <Field label="Full name" autoComplete="name" autoFocus {...field('name')} />
        <Field label="Age" inputMode="numeric" maxLength={3} {...field('age')} />
        <ChoiceChips
          label="Sex"
          options={SEXES}
          value={values.sex}
          error={errors.sex}
          onChange={(sex) => change('sex', sex)}
        />
        <div className="mt-auto pt-6">
          <Button type="submit" arrow disabled={isSending}>
            Continue
          </Button>
        </div>
      </form>
    </main>
  );
}
