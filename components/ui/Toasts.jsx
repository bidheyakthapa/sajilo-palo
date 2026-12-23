'use client';

import { usePathname } from 'next/navigation';
import toast, { ToastBar, Toaster } from 'react-hot-toast';

// On a phone the heading and the back arrow are at the top, and the main buttons at the bottom.
// A message is shown far enough from the edge to cover none of them.
const ABOVE_THE_BUTTONS = { position: 'bottom-center', containerStyle: { bottom: 200 } };
// The sign-in has its field where that would be, but free space under the heading.
const UNDER_THE_HEADING = { position: 'top-center', containerStyle: { top: 130 } };
const AT_THE_TOP = { position: 'top-center' };

/**
 * Shows short messages on every page. Send one with `toast.error(message)`.
 * Staff see them at the top, and patients where they cover nothing important. A tap closes one.
 */
export function Toasts() {
  return (
    <Toaster
      {...choosePlace(usePathname())}
      containerClassName="print:hidden"
      toastOptions={{
        duration: 5000,
        className: 'font-sans text-body text-ink',
        success: { iconTheme: { primary: 'var(--color-brand)', secondary: 'var(--color-white)' } },
        error: {
          duration: 12_000, // time to read what went wrong
          iconTheme: { primary: 'var(--color-danger)', secondary: 'var(--color-white)' },
        },
      }}
    >
      {(message) => <Message message={message} />}
    </Toaster>
  );
}

function choosePlace(path) {
  if (path === '/patient/sign-in') return UNDER_THE_HEADING;
  return path.startsWith('/patient') ? ABOVE_THE_BUTTONS : AT_THE_TOP;
}

function Message({ message }) {
  return (
    <ToastBar toast={message}>
      {({ icon, message: text }) => (
        <button
          type="button"
          title="Close"
          onClick={() => toast.dismiss(message.id)}
          className="flex min-h-12 items-center text-left"
        >
          {icon}
          {text}
        </button>
      )}
    </ToastBar>
  );
}
