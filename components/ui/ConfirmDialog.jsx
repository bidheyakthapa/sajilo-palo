'use client';

import { useEffect, useId, useRef } from 'react';
import { Button } from '@/components/ui/Button';

/**
 * Asks before something that is hard to undo, such as leaving the line.
 * The safe answer is the big button, so a quick tap does no harm.
 * The browser's own <dialog> keeps the keyboard inside, and Escape means the safe answer.
 * Close it before showing a toast, because toasts appear behind an open dialog.
 */
export function ConfirmDialog({ open, title, children, safeLabel, dangerLabel, onSafe, onDanger }) {
  const dialog = useRef(null);
  const titleId = useId();

  useEffect(() => {
    if (open) dialog.current.showModal();
    else dialog.current.close();
  }, [open]);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onCancel={onSafe}
      className="m-auto w-full max-w-sm rounded-button p-6 text-ink backdrop:bg-ink/60"
    >
      <h2 id={titleId} className="text-subtitle font-bold">
        {title}
      </h2>
      <div className="mt-2 mb-6">{children}</div>
      <Button onClick={onSafe}>{safeLabel}</Button>
      <div className="mt-2 flex justify-center">
        <Button look="danger" onClick={onDanger}>
          {dangerLabel}
        </Button>
      </div>
    </dialog>
  );
}
