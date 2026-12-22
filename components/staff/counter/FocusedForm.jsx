import { useEffect, useRef } from 'react';

/**
 * A form that takes the focus when it opens and while it is being sent. Its buttons are off
 * then, and Enter must not fall through to the patient on the screen.
 */
export function FocusedForm({ onSubmit, children, ...formProps }) {
  const form = useRef(null);
  useEffect(() => form.current.focus(), []);

  function submit(event) {
    form.current.focus();
    onSubmit(event);
  }

  return (
    <form
      {...formProps}
      ref={form}
      tabIndex={-1}
      onSubmit={submit}
      className="flex flex-col gap-4 pt-2 pb-3 outline-none"
    >
      {children}
    </form>
  );
}
