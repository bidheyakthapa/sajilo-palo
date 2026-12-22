'use client';

import { Toaster } from 'react-hot-toast';

/** Shows short messages at the top of every page. Send one with `toast.error(message)`. */
export function Toasts() {
  return (
    <Toaster
      position="top-center"
      toastOptions={{
        duration: 5000,
        className: 'font-sans text-body text-ink',
        success: { iconTheme: { primary: 'var(--color-brand)', secondary: 'var(--color-white)' } },
        error: { iconTheme: { primary: 'var(--color-danger)', secondary: 'var(--color-white)' } },
      }}
    />
  );
}
