import { ConfirmDialog } from '@/components/ui/ConfirmDialog';

/** Asks before typed changes are lost. `leaving` comes from useSafeChoice. */
export function UnsavedDialog({ leaving }) {
  if (!leaving) return null;
  return (
    <ConfirmDialog
      open
      title="Leave without saving?"
      safeLabel="Stay here"
      dangerLabel="Leave without saving"
      onSafe={leaving.onStay}
      onDanger={leaving.onLeave}
    >
      Your changes are not saved yet.
    </ConfirmDialog>
  );
}
