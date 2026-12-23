'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import { sendJson } from '@/lib/api/request';
import { useLock } from '@/lib/api/useLock';
import { checkInput } from '@/lib/validation/checkInput';

/**
 * Runs one form: checks it with its schema, sends it to `path`, and keeps the messages.
 * `onSuccess` receives the server's answer and what was sent.
 * `onError` is only for a form that must do more than show the message.
 * `send` is sendForm for a form with a file.
 * After success the form stays locked, because most forms then open another page.
 * A form that stays on its page calls `unlock` when it may be sent again.
 */
export function useForm({ schema, path, startValues, onSuccess, onError, send = sendJson }) {
  const [values, setValues] = useState(startValues);
  const [errors, setErrors] = useState({});
  const { isLocked: isSending, lock, unlock } = useLock();

  function change(name, value) {
    setValues((current) => ({ ...current, [name]: value }));
  }

  async function submit(event) {
    event.preventDefault();
    if (!lock()) return;

    setErrors({});
    toast.dismiss(); // the message about the last try is no longer true
    let answer;
    try {
      checkInput(schema, values);
      answer = await send('POST', path, values);
    } catch (error) {
      setErrors(error.fields ?? {});
      toast.error(error.message);
      unlock();
      onError?.(error);
      return;
    }
    onSuccess(answer, values);
  }

  /** Connects an input to its value and message: <Field label="Name" {...field('name')} /> */
  function field(name) {
    return {
      name,
      value: values[name],
      error: errors[name],
      onChange: (event) => change(name, event.target.value),
    };
  }

  /** Everything the form element needs: <form {...formProps}> */
  const formProps = {
    onSubmit: submit,
    onKeyDown: ignoreHeldEnter,
    noValidate: true, // only our own messages, not the browser's
  };

  return { values, errors, isSending, change, field, formProps, unlock };
}

// Enter that is still held down from the last screen would send this form again and again.
// In a box with several lines it only adds new lines, so there it is left alone.
function ignoreHeldEnter(event) {
  const isHeld = event.key === 'Enter' && event.repeat;
  if (isHeld && event.target.tagName !== 'TEXTAREA') event.preventDefault();
}
