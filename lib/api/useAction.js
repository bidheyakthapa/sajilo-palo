'use client';

import { useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { sendJson } from '@/lib/api/request';

/**
 * Runs buttons that send something without a form. If it fails, the message is shown.
 * `run(path, data, onSuccess)` sends a POST. `isBusy` turns the buttons off meanwhile.
 */
export function useAction({ onError } = {}) {
  const [isBusy, setIsBusy] = useState(false);
  // A second click can come before React has drawn the button as disabled. A ref changes at once.
  const isRunning = useRef(false);

  async function run(path, data, onSuccess, method = 'POST') {
    if (isRunning.current) return;
    isRunning.current = true;
    setIsBusy(true);
    toast.dismiss(); // the message about the last try is no longer true
    try {
      const answer = await sendJson(method, path, data);
      onSuccess(answer);
    } catch (error) {
      toast.error(error.message);
      onError?.(error);
    } finally {
      isRunning.current = false;
      setIsBusy(false);
    }
  }

  return { run, isBusy };
}
