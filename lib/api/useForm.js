'use client';

import { useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { sendJson } from '@/lib/api/request';
import { checkInput } from '@/lib/validation/checkInput';

/**
 * Runs one form: checks it with its schema, sends it to `path`, and keeps the messages.
 * `onSuccess` receives the server's answer and what was sent.
 * `onError` is only for a form that must do more than show the message.
 * After success the form stays locked, because most forms then open another page.
 * A form that stays on its page calls `unlock` when it may be sent again.
 */
export function useForm({ schema, path, startValues, onSuccess, onError }) {
  const [values, setValues] = useState(startValues);
  const [errors, setErrors] = useState({});
  const [isSending, setIsSending] = useState(false);
  // A second click can come before React has drawn the button as disabled. A ref changes at once.
  const isLocked = useRef(false);

  function lock() {
    isLocked.current = true;
    setIsSending(true);
  }

  function unlock() {
    isLocked.current = false;
    setIsSending(false);
  }

  function change(name, value) {
    setValues((current) => ({ ...current, [name]: value }));
  }

  async function submit(event) {
    event.preventDefault();
    if (isLocked.current) return;

    lock();
    setErrors({});
    toast.dismiss(); // the message about the last try is no longer true
    let answer;
    try {
      checkInput(schema, values);
      answer = await sendJson('POST', path, values);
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

  return { values, errors, isSending, change, field, submit, unlock };
}
