'use client';

import { useEffect, useId, useRef } from 'react';

/**
 * A box in front of the page with a title. The browser's own <dialog> keeps the keyboard
 * inside, and Escape calls `onClose`.
 * Close it before showing a toast, because toasts appear behind an open dialog.
 */
export function Dialog({ open, title, onClose, children }) {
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
      onCancel={onClose}
      className="m-auto w-full max-w-sm rounded-button p-6 text-ink backdrop:bg-ink/60"
    >
      <h2 id={titleId} className="text-subtitle font-bold">
        {title}
      </h2>
      {children}
    </dialog>
  );
}
