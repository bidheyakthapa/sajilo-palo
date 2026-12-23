import toast from 'react-hot-toast';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Field } from '@/components/ui/Field';
import { useForm } from '@/lib/api/useForm';
import { newPinSchema } from '@/lib/validation/admin/staff';

/** Gives a new PIN to `person`, { staffId, name, isBlocked }. A blocked one can then work again. */
export function NewPinDialog({ person, onSaved, onClose }) {
  const { field, formProps, isSending } = useForm({
    schema: newPinSchema,
    path: `/api/admin/staff/${person.staffId}/pin`,
    startValues: { id: person.staffId, pin: '', letsBackIn: person.isBlocked },
    onSuccess: () => {
      onClose();
      toast.success(`${person.name} can sign in with the new PIN.`);
      onSaved();
    },
    // A message that belongs to no field would be hidden behind the dialog.
    onError: ({ fields }) => {
      if (!fields) onClose();
    },
  });

  return (
    <Dialog
      open
      title={person.isBlocked ? `Let ${person.name} back in` : `New PIN for ${person.name}`}
      onClose={onClose}
    >
      <form {...formProps} className="mt-4 flex flex-col gap-4">
        <Field
          label="New 6-digit PIN"
          inputMode="numeric"
          maxLength={6}
          autoComplete="off"
          {...field('pin')}
        />
        <p className="text-label text-muted">
          Tell it to them yourself. It is not shown again. If they are signed in now, they must sign
          in again.
        </p>
        <Button type="submit" disabled={isSending}>
          Save the PIN
        </Button>
        <Button look="soft" size="medium" onClick={onClose}>
          Go back
        </Button>
      </form>
    </Dialog>
  );
}
