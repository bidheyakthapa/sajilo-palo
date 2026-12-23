'use client';

import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { PatientPage } from '@/components/patient/PatientPage';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { ChoiceChips } from '@/components/ui/ChoiceChips';
import { Field } from '@/components/ui/Field';
import { PageHeading } from '@/components/ui/PageHeading';
import { useForm } from '@/lib/api/useForm';
import { firstName } from '@/lib/firstName';
import { ADULT_AGE, familyMemberSchema, RELATIONS } from '@/lib/validation/family';
import { SEXES } from '@/lib/validation/person';

/** The form that adds someone to the family. Only an adult has to agree. */
export function AddPersonScreen() {
  const router = useRouter();
  const { values, errors, change, field, formProps, isSending } = useForm({
    schema: familyMemberSchema,
    path: '/api/family',
    startValues: { name: '', age: '', sex: '', relation: '', hasAgreed: false },
    onSuccess(answer, { name }) {
      toast.success(`${firstName(name.trim())} is added.`);
      router.push('/patient/family');
    },
    onError(error) {
      // The form goes to the wrong field, with these words under it. A pop-up covers the choices.
      if (error.code === 'invalid_input') toast.remove();
    },
  });

  return (
    <PatientPage>
      <PageHeading title="Add someone" backHref="/patient/family" />
      <form {...formProps} className="mt-6 flex grow flex-col gap-5">
        <Field label="Full name" autoComplete="off" {...field('name')} />
        <Field label="Age" inputMode="numeric" maxLength={3} {...field('age')} />
        <ChoiceChips
          label="Sex"
          options={SEXES}
          value={values.sex}
          error={errors.sex}
          onChange={(sex) => change('sex', sex)}
        />
        <ChoiceChips
          label="Who is this to you?"
          options={RELATIONS}
          value={values.relation}
          error={errors.relation}
          onChange={(relation) => change('relation', relation)}
        />
        {Number(values.age) >= ADULT_AGE && (
          <Checkbox
            checked={values.hasAgreed}
            error={errors.hasAgreed}
            onChange={(hasAgreed) => change('hasAgreed', hasAgreed)}
          >
            This person agrees that I add them and see their visits.
          </Checkbox>
        )}
        <div className="mt-auto pt-6">
          <Button type="submit" arrow disabled={isSending}>
            Add to my family
          </Button>
        </div>
      </form>
    </PatientPage>
  );
}
