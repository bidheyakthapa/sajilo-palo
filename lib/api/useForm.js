'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import { sendJson } from '@/lib/api/request';
import { checkInput } from '@/lib/validation/checkInput';

/**
 * Runs one form: checks it with its schema, sends it to `path`, and keeps the messages.
 * `onSuccess` receives the server's answer. `onError` is only for a form that must do
 * something more than show the message.
 */
export function useForm({ schema, path, startValues, onSuccess, onError }) {
  const [values, setValues] = useState(startValues);
  const [errors, setErrors] = useState({});
  const [isSending, setIsSending] = useState(false);

  function change(name, value) {
    setValues((current) => ({ ...current, [name]: value }));
  }

  async function submit(event) {
    event.preventDefault();
    setErrors({});
    setIsSending(true);
    let answer;
    try {
      checkInput(schema, values);
      answer = await sendJson('POST', path, values);
    } catch (error) {
      setErrors(error.fields ?? {});
      toast.error(error.message);
      onError?.(error);
      return;
    } finally {
      setIsSending(false);
    }
    onSuccess(answer);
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

  return { values, errors, isSending, change, field, submit };
}
