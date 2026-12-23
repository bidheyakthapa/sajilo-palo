import toast from 'react-hot-toast';
import { Button } from '@/components/ui/Button';
import { ChoiceChips } from '@/components/ui/ChoiceChips';
import { Field } from '@/components/ui/Field';
import { useForm } from '@/lib/api/useForm';
import { placeOf } from '@/lib/auth/places';
import { addStaffSchema, OTHER_ROLES } from '@/lib/validation/admin/staff';

const EMPTY = { name: '', role: '', staffNo: '', pin: '' };
const ROLES = OTHER_ROLES.map((role) => ({ value: role, label: placeOf(role).label }));

/** Adds a person, who can then sign in at once. */
export function AddStaffForm({ onAdded }) {
  const form = useForm({
    schema: addStaffSchema,
    path: '/api/admin/staff',
    startValues: EMPTY,
    onSuccess: (answer, { name }) => {
      toast.success(`${name} can sign in now.`);
      for (const [key, value] of Object.entries(EMPTY)) form.change(key, value);
      form.unlock();
      onAdded();
    },
  });
  const { values, errors, field, change, formProps, isSending } = form;
  const number = { inputMode: 'numeric', autoComplete: 'off' };

  return (
    <form {...formProps} className="flex flex-col gap-4">
      <h2 className="text-subtitle font-bold">Add someone</h2>
      <Field label="Full name" autoComplete="off" {...field('name')} />
      <ChoiceChips
        label="Where do they work?"
        options={ROLES}
        columns={2}
        value={values.role}
        error={errors.role}
        onChange={(role) => change('role', role)}
      />
      <div className="grid grid-cols-2 items-start gap-3.5">
        <Field label="Staff number" maxLength={4} {...number} {...field('staffNo')} />
        <Field label="First PIN" maxLength={6} {...number} {...field('pin')} />
      </div>
      <p className="text-label text-muted">
        The number has 4 digits and the PIN has 6. Doctors are added on their own page.
      </p>
      <Button type="submit" disabled={isSending}>
        Add this person
      </Button>
    </form>
  );
}
