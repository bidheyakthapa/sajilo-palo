'use client';

import { useId, useLayoutEffect, useRef } from 'react';

const WIDTHS = { narrow: 'max-w-sm', wide: 'max-w-2xl' };

/**
 * A box in front of the page with a title. The browser's own <dialog> keeps the keyboard
 * inside, and Escape calls `onClose`.
 * Close it before showing a toast, because toasts appear behind an open dialog.
 */
export function Dialog({ open, title, size = 'narrow', onClose, children }) {
  const dialog = useRef(null);
  const titleId = useId();

  // A layout effect cleans up while the box is still on the page. Closing it there gives the
  // keyboard focus back to the button that opened it.
  useLayoutEffect(() => {
    if (!open) return undefined;
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, [open]);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onCancel={onClose}
      className={`m-auto w-full rounded-button p-6 text-ink backdrop:bg-ink/60 ${WIDTHS[size]}`}
    >
      <h2 id={titleId} className="text-subtitle font-bold">
        {title}
      </h2>
      {children}
    </dialog>
  );
}
