import toast from 'react-hot-toast';
import { Button } from '@/components/ui/Button';
import { ChoiceChips } from '@/components/ui/ChoiceChips';
import { Dialog } from '@/components/ui/Dialog';
import { ErrorState, Loading } from '@/components/ui/ScreenStates';
import { useForm } from '@/lib/api/useForm';
import { useLiveData } from '@/lib/api/useLiveData';
import { openDeskSchema } from '@/lib/validation/admin/staff';

/** Opens a closed desk, { id, name }. The admin says who will be there. */
export function OpenDeskDialog({ desk, onSaved, onClose }) {
  const { data, error, refresh } = useLiveData('/api/admin/desks');
  const freeStaff = data?.desks.find(({ id }) => id === desk.id)?.freeStaff;

  return (
    <Dialog open title={`Open ${desk.name}`} onClose={onClose}>
      {!data && (error ? <ErrorState message={error.message} onRetry={refresh} /> : <Loading />)}
      {freeStaff?.length > 0 && (
        <OpenDeskForm desk={desk} freeStaff={freeStaff} onSaved={onSaved} onClose={onClose} />
      )}
      {freeStaff?.length === 0 && (
        <p className="mt-2 mb-6">
          Everyone who can work here already has a desk. You can add someone under Other staff.
        </p>
      )}
      <div className="mt-3">
        <Button look="soft" size="medium" onClick={onClose}>
          Go back
        </Button>
      </div>
    </Dialog>
  );
}

function OpenDeskForm({ desk, freeStaff, onSaved, onClose }) {
  const { values, errors, change, formProps, isSending } = useForm({
    schema: openDeskSchema,
    path: `/api/admin/desks/${desk.id}/open`,
    startValues: { id: desk.id, staffId: null },
    onSuccess: ({ deskName, staffName }) => {
      onClose();
      toast.success(`${deskName} is open. Ask ${staffName} to go there now.`);
      onSaved();
    },
    onError: ({ fields }) => {
      if (!fields) onClose();
    },
  });

  return (
    <form {...formProps} className="mt-2 flex flex-col gap-4">
      <p>Patients are sent there at once, so someone must be ready.</p>
      <ChoiceChips
        label="Who will work there?"
        columns={2}
        options={freeStaff.map(({ id, name }) => ({ value: id, label: name }))}
        value={values.staffId}
        error={errors.staffId}
        onChange={(staffId) => change('staffId', staffId)}
      />
      <Button type="submit" disabled={isSending}>
        Open {desk.name}
      </Button>
    </form>
  );
}
