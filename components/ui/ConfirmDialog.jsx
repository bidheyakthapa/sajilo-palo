import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';

/**
 * Asks before something that is hard to undo, such as leaving the line.
 * The safe answer is the big button, so a quick tap does no harm. Escape means it too.
 */
export function ConfirmDialog({ open, title, children, safeLabel, dangerLabel, onSafe, onDanger }) {
  return (
    <Dialog open={open} title={title} onClose={onSafe}>
      <div className="mt-2 mb-6">{children}</div>
      <Button onClick={onSafe}>{safeLabel}</Button>
      <div className="mt-2 flex justify-center">
        <Button look="danger" onClick={onDanger}>
          {dangerLabel}
        </Button>
      </div>
    </Dialog>
  );
}
