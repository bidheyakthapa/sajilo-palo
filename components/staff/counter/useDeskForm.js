import { useState } from 'react';
import toast from 'react-hot-toast';
import { checkInput } from '@/lib/validation/checkInput';

/**
 * Finishes the patient at a desk: checks what is on the screen with the rules of the server,
 * sends it, and says where the patient goes next. `errors` holds one message for each part
 * that is wrong, from this check or from the server. `send` comes from CounterScreen.
 */
export function useDeskForm({ schema, path, send }) {
  const [errors, setErrors] = useState({});

  async function finish(values) {
    setErrors({});
    try {
      checkInput(schema, values);
    } catch (error) {
      setErrors(error.fields ?? {});
      toast.error(error.message);
      return;
    }
    const error = await send(path, values, ({ message }) => toast.success(message));
    if (error) setErrors(error.fields ?? {});
  }

  /** For when something on the screen changes, because the old message may be wrong then. */
  const clearErrors = () => setErrors({});

  return { errors, finish, clearErrors };
}
