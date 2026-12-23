'use client';

import toast from 'react-hot-toast';
import { sendJson } from '@/lib/api/request';
import { useLock } from '@/lib/api/useLock';

/**
 * Runs buttons that send something without a form. If it fails, the message is shown.
 * `run(path, data, onSuccess)` sends a POST. `isBusy` turns the buttons off meanwhile. If
 * `onSuccess` returns a promise, such as a refresh, they stay off until that is done too.
 */
export function useAction({ onError } = {}) {
  const { isLocked: isBusy, lock, unlock } = useLock();

  async function run(path, data, onSuccess, method = 'POST') {
    if (!lock()) return;
    toast.dismiss(); // the message about the last try is no longer true
    try {
      const answer = await sendJson(method, path, data);
      await onSuccess(answer);
    } catch (error) {
      toast.error(error.message);
      onError?.(error);
    } finally {
      unlock();
    }
  }

  return { run, isBusy };
}
